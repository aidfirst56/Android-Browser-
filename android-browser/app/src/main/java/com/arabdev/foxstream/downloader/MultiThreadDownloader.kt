package com.arabdev.foxstream.downloader

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import java.io.File
import java.io.RandomAccessFile
import java.util.concurrent.TimeUnit

class MultiThreadDownloader(
    private val defaultThreads: Int = 8,
    private val outputDir: File
) {
    private val client = OkHttpClient.Builder()
        .followRedirects(true)
        .followSslRedirects(true)
        .connectTimeout(20, TimeUnit.SECONDS)
        .readTimeout(60, TimeUnit.SECONDS)
        .build()

    suspend fun downloadParallel(
        url: String,
        fileName: String,
        threadCount: Int = defaultThreads,
        onProgress: (percent: Int, downloadedBytes: Long, totalBytes: Long) -> Unit
    ): File = withContext(Dispatchers.IO) {
        if (!outputDir.exists()) outputDir.mkdirs()
        val safeName = fileName.replace(Regex("[^a-zA-Z0-9._-]"), "_").ifBlank { "download_${System.currentTimeMillis()}.mp4" }
        val target = File(outputDir, safeName)

        val headInfo = probeServer(url)
        val total = headInfo.first
        val supportsRange = headInfo.second

        if (!supportsRange || total <= 1024L * 256L) {
            return@withContext downloadSingle(url, target, total, onProgress)
        }

        val safeThreads = threadCount.coerceIn(1, 16)
        RandomAccessFile(target, "rw").use { raf ->
            raf.setLength(total)
        }

        val chunkSize = total / safeThreads
        val lock = Any()
        var totalDownloaded = 0L

        val jobs = (0 until safeThreads).map { index ->
            async {
                val start = index * chunkSize
                val end = if (index == safeThreads - 1) total - 1 else (start + chunkSize - 1)
                downloadRange(url, target, start, end) { delta ->
                    synchronized(lock) {
                        totalDownloaded += delta
                        val pct = ((totalDownloaded * 100L) / total).toInt().coerceIn(0, 100)
                        onProgress(pct, totalDownloaded, total)
                    }
                }
            }
        }
        jobs.awaitAll()
        onProgress(100, total, total)
        target
    }

    private fun probeServer(url: String): Pair<Long, Boolean> {
        return try {
            val req = Request.Builder().url(url).head().build()
            client.newCall(req).execute().use { res ->
                val len = res.header("Content-Length")?.toLongOrNull() ?: -1L
                val acceptRanges = res.header("Accept-Ranges")?.contains("bytes", ignoreCase = true) == true
                len to (acceptRanges && len > 0L)
            }
        } catch (_: Exception) {
            -1L to false
        }
    }

    private fun downloadRange(
        url: String,
        target: File,
        start: Long,
        end: Long,
        onBytes: (Long) -> Unit
    ) {
        val req = Request.Builder()
            .url(url)
            .header("Range", "bytes=$start-$end")
            .build()
        client.newCall(req).execute().use { res ->
            if (!res.isSuccessful) throw IllegalStateException("HTTP ${res.code}")
            val body = res.body ?: throw IllegalStateException("Empty body")
            RandomAccessFile(target, "rw").use { raf ->
                raf.seek(start)
                body.byteStream().use { input ->
                    val buffer = ByteArray(16 * 1024)
                    var read: Int
                    while (input.read(buffer).also { read = it } != -1) {
                        raf.write(buffer, 0, read)
                        onBytes(read.toLong())
                    }
                }
            }
        }
    }

    private fun downloadSingle(
        url: String,
        target: File,
        knownTotal: Long,
        onProgress: (percent: Int, downloadedBytes: Long, totalBytes: Long) -> Unit
    ): File {
        val req = Request.Builder().url(url).build()
        client.newCall(req).execute().use { res ->
            if (!res.isSuccessful) throw IllegalStateException("HTTP ${res.code}")
            val body = res.body ?: throw IllegalStateException("Empty body")
            val total = if (knownTotal > 0L) knownTotal else body.contentLength()
            var downloaded = 0L
            target.outputStream().use { output ->
                body.byteStream().use { input ->
                    val buffer = ByteArray(16 * 1024)
                    var read: Int
                    while (input.read(buffer).also { read = it } != -1) {
                        output.write(buffer, 0, read)
                        downloaded += read
                        val pct = if (total > 0L) ((downloaded * 100L) / total).toInt().coerceIn(0, 100) else 0
                        onProgress(pct, downloaded, total)
                    }
                }
            }
            onProgress(100, downloaded, if (total > 0L) total else downloaded)
        }
        return target
    }
}
