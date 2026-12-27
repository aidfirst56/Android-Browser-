package com.arabdev.foxstream.downloader

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import java.io.File
import java.io.RandomAccessFile

class MultiThreadDownloader(
    private val defaultThreads: Int = 8,
    private val outputDir: File
) {
    private val client = OkHttpClient.Builder().build()

    suspend fun downloadParallel(
        url: String,
        fileName: String,
        threadCount: Int = defaultThreads,
        onProgress: (percent: Int) -> Unit
    ): File = withContext(Dispatchers.IO) {
        val target = File(outputDir, fileName)
        val contentLength = fetchContentLength(url)
        val safeThreads = threadCount.coerceIn(1, 16)

        RandomAccessFile(target, "rw").use { raf ->
            raf.setLength(contentLength)
        }

        val chunkSize = contentLength / safeThreads
        var completedChunks = 0

        val jobs = (0 until safeThreads).map { index ->
            async {
                val start = index * chunkSize
                val end = if (index == safeThreads - 1) contentLength - 1 else (start + chunkSize - 1)
                downloadRange(url, target, start, end)
                synchronized(this@MultiThreadDownloader) {
                    completedChunks++
                    onProgress((completedChunks * 100) / safeThreads)
                }
            }
        }
        jobs.awaitAll()
        target
    }

    private fun fetchContentLength(url: String): Long {
        val req = Request.Builder().url(url).head().build()
        client.newCall(req).execute().use { res ->
            return res.header("Content-Length")?.toLongOrNull() ?: 0L
        }
    }

    private fun downloadRange(url: String, target: File, start: Long, end: Long) {
        val req = Request.Builder()
            .url(url)
            .header("Range", "bytes=$start-$end")
            .build()
        client.newCall(req).execute().use { res ->
            val body = res.body ?: return
            RandomAccessFile(target, "rw").use { raf ->
                raf.seek(start)
                body.byteStream().use { input ->
                    val buffer = ByteArray(16 * 1024)
                    var read: Int
                    while (input.read(buffer).also { read = it } != -1) {
                        raf.write(buffer, 0, read)
                    }
                }
            }
        }
    }
}
