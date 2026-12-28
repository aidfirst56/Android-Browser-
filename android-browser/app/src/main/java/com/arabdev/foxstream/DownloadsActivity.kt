package com.arabdev.foxstream

import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.os.Environment
import android.view.View
import android.widget.Button
import android.widget.EditText
import android.widget.ImageButton
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import com.arabdev.foxstream.data.BrowserStore
import com.arabdev.foxstream.downloader.MultiThreadDownloader
import com.arabdev.foxstream.util.AppStrings
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import java.io.File

class DownloadsActivity : AppCompatActivity() {

    private lateinit var store: BrowserStore
    private lateinit var listContainer: LinearLayout
    private lateinit var urlInput: EditText
    private lateinit var threadsBtn: Button
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private val threadOptions = intArrayOf(4, 8, 16)
    private var selectedThreads = 8

    private val isAr: Boolean
        get() = store.isArabic

    private fun tr(en: String, ar: String): String = AppStrings.t(isAr, en, ar)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_downloads)

        store = BrowserStore(this)
        val root = findViewById<LinearLayout>(R.id.dlRoot)
        root.layoutDirection = if (isAr) View.LAYOUT_DIRECTION_RTL else View.LAYOUT_DIRECTION_LTR
        ViewCompat.setOnApplyWindowInsetsListener(root) { v, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.ime())
            v.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            insets
        }

        selectedThreads = store.defaultThreads.let { if (it in threadOptions) it else 8 }

        listContainer = findViewById(R.id.dlListContainer)
        urlInput = findViewById(R.id.dlUrlInput)
        threadsBtn = findViewById(R.id.dlThreadsBtn)

        val backBtn = findViewById<ImageButton>(R.id.dlBackBtn)
        backBtn.setImageResource(if (isAr) R.drawable.ic_forward else R.drawable.ic_back)
        backBtn.setOnClickListener { finish() }

        findViewById<TextView>(R.id.dlHeaderTitle).text = tr("Fast Downloads", "التنزيلات السريعة")
        urlInput.hint = tr("Paste video or file URL...", "الصق رابط الفيديو أو الملف...")
        val startBtn = findViewById<Button>(R.id.dlStartBtn)
        startBtn.text = tr("Download", "بدء التحميل")

        updateThreadsButton()

        threadsBtn.setOnClickListener {
            val idx = threadOptions.indexOf(selectedThreads)
            selectedThreads = threadOptions[(idx + 1) % threadOptions.size]
            store.defaultThreads = selectedThreads
            updateThreadsButton()
        }

        startBtn.setOnClickListener {
            val url = urlInput.text.toString().trim()
            if (!url.startsWith("http")) {
                Toast.makeText(this, tr("Enter a valid download URL", "أدخل رابط تحميل صحيحاً"), Toast.LENGTH_SHORT).show()
                return@setOnClickListener
            }
            urlInput.setText("")
            startDownload(url, selectedThreads)
        }

        val incomingUrl = intent.getStringExtra("download_url")
        if (!incomingUrl.isNullOrBlank() && incomingUrl.startsWith("http")) {
            urlInput.setText(incomingUrl)
        }

        loadExistingFiles()
    }

    private fun updateThreadsButton() {
        threadsBtn.text = if (isAr) {
            if (selectedThreads == 16) "16 مساراً" else "$selectedThreads مسارات"
        } else {
            "$selectedThreads Threads"
        }
    }

    private fun downloadDir(): File =
        getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS) ?: filesDir

    private fun loadExistingFiles() {
        listContainer.removeAllViews()
        val files = downloadDir().listFiles()?.sortedByDescending { it.lastModified() }.orEmpty()
        for (file in files) {
            if (file.isFile) addCompletedCard(file)
        }
        if (files.isEmpty()) {
            listContainer.addView(TextView(this).apply {
                text = tr("No downloaded files yet.", "لا توجد ملفات محمّلة بعد.")
                textSize = 13f
                setTextColor(ContextCompat.getColor(this@DownloadsActivity, R.color.text_secondary))
                setPadding(12, 24, 12, 24)
            })
        }
    }

    private fun startDownload(url: String, threads: Int) {
        val guessedName = Uri.parse(url).lastPathSegment
            ?.takeIf { it.isNotBlank() && it.contains(".") }
            ?: "video_${System.currentTimeMillis()}.mp4"

        val card = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(Color.WHITE)
            setPadding(28, 22, 28, 22)
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply { bottomMargin = 16 }
        }

        val titleView = TextView(this).apply {
            text = guessedName
            textSize = 14f
            setTypeface(typeface, android.graphics.Typeface.BOLD)
            setTextColor(ContextCompat.getColor(this@DownloadsActivity, R.color.text_primary))
        }

        val statusView = TextView(this).apply {
            text = tr("Downloading with $threads threads...", "جارٍ التحميل باستخدام $threads مسارات...")
            textSize = 12f
            setTextColor(ContextCompat.getColor(this@DownloadsActivity, R.color.text_secondary))
        }

        val bar = ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal).apply {
            max = 100
            progress = 0
        }

        card.addView(titleView)
        card.addView(statusView)
        card.addView(bar)
        listContainer.addView(card, 0)

        val downloader = MultiThreadDownloader(defaultThreads = threads, outputDir = downloadDir())
        scope.launch {
            try {
                val file = downloader.downloadParallel(url, guessedName, threads) { pct, done, total ->
                    runOnUiThread {
                        bar.progress = pct
                        val doneMb = String.format("%.1f", done / (1024f * 1024f))
                        val totalMb = if (total > 0) String.format("%.1f", total / (1024f * 1024f)) else "?"
                        statusView.text = "$pct%  ($doneMb / $totalMb MB)"
                    }
                }
                statusView.text = tr("Completed", "مكتمل")
                card.addView(Button(this@DownloadsActivity).apply {
                    text = tr("Play", "تشغيل")
                    setBackgroundColor(ContextCompat.getColor(this@DownloadsActivity, R.color.brand_ember))
                    setTextColor(Color.WHITE)
                    setOnClickListener {
                        startActivity(Intent(this@DownloadsActivity, UCVideoPlayerActivity::class.java).apply {
                            putExtra("video_url", Uri.fromFile(file).toString())
                            putExtra("video_title", file.name)
                        })
                    }
                })
            } catch (e: Exception) {
                statusView.text = tr("Failed: ${e.message ?: "error"}", "فشل التحميل: ${e.message ?: "خطأ"}")
            }
        }
    }

    private fun addCompletedCard(file: File) {
        val card = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(Color.WHITE)
            setPadding(28, 22, 28, 22)
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply { bottomMargin = 14 }
        }

        val sizeMb = String.format("%.1f", file.length() / (1024f * 1024f))
        card.addView(TextView(this).apply {
            text = file.name
            textSize = 14f
            setTypeface(typeface, android.graphics.Typeface.BOLD)
            setTextColor(ContextCompat.getColor(this@DownloadsActivity, R.color.text_primary))
        })
        card.addView(TextView(this).apply {
            text = "${tr("Completed", "مكتمل")} · $sizeMb MB"
            textSize = 12f
            setTextColor(ContextCompat.getColor(this@DownloadsActivity, R.color.text_secondary))
        })

        val actions = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        actions.addView(Button(this).apply {
            text = tr("Play", "تشغيل")
            setBackgroundColor(ContextCompat.getColor(this@DownloadsActivity, R.color.brand_ember))
            setTextColor(Color.WHITE)
            setOnClickListener {
                startActivity(Intent(this@DownloadsActivity, UCVideoPlayerActivity::class.java).apply {
                    putExtra("video_url", Uri.fromFile(file).toString())
                    putExtra("video_title", file.name)
                })
            }
        })
        actions.addView(Button(this).apply {
            text = tr("Delete", "حذف")
            setOnClickListener {
                file.delete()
                loadExistingFiles()
            }
        })
        card.addView(actions)
        listContainer.addView(card)
    }

    override fun onDestroy() {
        scope.cancel()
        super.onDestroy()
    }
}
