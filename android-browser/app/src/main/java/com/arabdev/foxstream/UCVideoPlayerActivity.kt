package com.arabdev.foxstream

import android.annotation.SuppressLint
import android.content.Intent
import android.media.AudioManager
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.GestureDetector
import android.view.MotionEvent
import android.view.View
import android.widget.Button
import android.widget.ImageButton
import android.widget.LinearLayout
import android.widget.SeekBar
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity
import androidx.media3.common.MediaItem
import androidx.media3.common.PlaybackParameters
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.ui.AspectRatioFrameLayout
import androidx.media3.ui.PlayerView
import com.arabdev.foxstream.data.BrowserStore
import com.arabdev.foxstream.util.AppStrings
import kotlin.math.abs

class UCVideoPlayerActivity : AppCompatActivity() {

    private lateinit var store: BrowserStore
    private lateinit var player: ExoPlayer
    private lateinit var playerView: PlayerView
    private lateinit var topBar: LinearLayout
    private lateinit var bottomBar: LinearLayout
    private lateinit var gestureHud: TextView
    private lateinit var seekBar: SeekBar
    private lateinit var currentTimeText: TextView
    private lateinit var durationTimeText: TextView
    private lateinit var playPauseBtn: Button
    private lateinit var speedBtn: Button
    private lateinit var aspectBtn: Button
    private lateinit var lockBtn: Button
    private lateinit var audioManager: AudioManager

    private val isAr: Boolean
        get() = store.isArabic

    private fun tr(en: String, ar: String): String = AppStrings.t(isAr, en, ar)

    private val speeds = floatArrayOf(0.5f, 0.75f, 1.0f, 1.25f, 1.5f, 2.0f, 3.0f)
    private var speedIndex = 2
    private var aspectIndex = 0
    private var isLocked = false
    private var controlsVisible = true
    private var videoUrl: String = ""

    private val handler = Handler(Looper.getMainLooper())
    private val updateRunnable = object : Runnable {
        override fun run() {
            val dur = player.duration.coerceAtLeast(0L)
            val pos = player.currentPosition.coerceAtLeast(0L)
            if (dur > 0L) {
                seekBar.max = (dur / 1000L).toInt()
                seekBar.progress = (pos / 1000L).toInt()
                durationTimeText.text = formatTime(dur)
            }
            currentTimeText.text = formatTime(pos)
            playPauseBtn.text = if (player.isPlaying) tr("Pause", "إيقاف") else tr("Play", "تشغيل")
            handler.postDelayed(this, 500L)
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_video_player)

        store = BrowserStore(this)
        videoUrl = intent.getStringExtra("video_url").orEmpty()
        val videoTitle = intent.getStringExtra("video_title").orEmpty().ifBlank { tr("Video Player", "مشغل الفيديو") }

        audioManager = getSystemService(AUDIO_SERVICE) as AudioManager
        playerView = findViewById(R.id.playerView)
        topBar = findViewById(R.id.playerTopBar)
        bottomBar = findViewById(R.id.playerBottomBar)
        gestureHud = findViewById(R.id.gestureHud)
        seekBar = findViewById(R.id.playerSeekBar)
        currentTimeText = findViewById(R.id.playerCurrentTime)
        durationTimeText = findViewById(R.id.playerDurationTime)
        playPauseBtn = findViewById(R.id.playerPlayPauseBtn)
        speedBtn = findViewById(R.id.playerSpeedBtn)
        aspectBtn = findViewById(R.id.playerAspectBtn)
        lockBtn = findViewById(R.id.playerLockBtn)

        findViewById<TextView>(R.id.playerTitle).text = videoTitle
        val closeBtn = findViewById<ImageButton>(R.id.playerCloseBtn)
        closeBtn.setImageResource(if (isAr) R.drawable.ic_forward else R.drawable.ic_back)
        closeBtn.setOnClickListener { finish() }

        aspectBtn.text = tr("Fit", "ملاءمة")
        lockBtn.text = tr("Lock", "قفل")

        val downloadBtn = findViewById<Button>(R.id.playerDownloadBtn)
        downloadBtn.text = tr("Download", "تحميل")
        downloadBtn.setOnClickListener {
            if (videoUrl.isNotBlank()) {
                startActivity(Intent(this, DownloadsActivity::class.java).apply {
                    putExtra("download_url", videoUrl)
                })
            }
        }

        val pipBtn = findViewById<Button>(R.id.playerPipBtn)
        pipBtn.text = tr("PiP", "تصغير")
        pipBtn.setOnClickListener {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                enterPictureInPictureMode()
            }
        }

        player = ExoPlayer.Builder(this).build()
        playerView.player = player
        if (videoUrl.isNotBlank()) {
            player.setMediaItem(MediaItem.fromUri(videoUrl))
            player.prepare()
            player.playWhenReady = true
        }

        setupControls()
        setupGestures()
        handler.post(updateRunnable)
    }

    private fun setupControls() {
        playPauseBtn.setOnClickListener {
            if (player.isPlaying) player.pause() else player.play()
        }

        speedBtn.setOnClickListener {
            speedIndex = (speedIndex + 1) % speeds.size
            val next = speeds[speedIndex]
            player.playbackParameters = PlaybackParameters(next)
            speedBtn.text = "${next}x"
        }

        aspectBtn.setOnClickListener {
            aspectIndex = (aspectIndex + 1) % 3
            when (aspectIndex) {
                0 -> {
                    playerView.resizeMode = AspectRatioFrameLayout.RESIZE_MODE_FIT
                    aspectBtn.text = tr("Fit", "ملاءمة")
                }
                1 -> {
                    playerView.resizeMode = AspectRatioFrameLayout.RESIZE_MODE_ZOOM
                    aspectBtn.text = tr("Zoom", "ملء")
                }
                else -> {
                    playerView.resizeMode = AspectRatioFrameLayout.RESIZE_MODE_FILL
                    aspectBtn.text = tr("Stretch", "تمديد")
                }
            }
        }

        lockBtn.setOnClickListener {
            isLocked = !isLocked
            lockBtn.text = if (isLocked) tr("Locked", "مقفل") else tr("Lock", "قفل")
            topBar.visibility = if (isLocked) View.GONE else View.VISIBLE
            bottomBar.visibility = if (isLocked) View.GONE else View.VISIBLE
        }

        seekBar.setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
            override fun onProgressChanged(seekBar: SeekBar?, progress: Int, fromUser: Boolean) {
                if (fromUser) player.seekTo(progress * 1000L)
            }
            override fun onStartTrackingTouch(seekBar: SeekBar?) {}
            override fun onStopTrackingTouch(seekBar: SeekBar?) {}
        })
    }

    @SuppressLint("ClickableViewAccessibility")
    private fun setupGestures() {
        val gestureSurface = findViewById<View>(R.id.gestureSurface)
        val detector = GestureDetector(this, object : GestureDetector.SimpleOnGestureListener() {
            override fun onSingleTapConfirmed(e: MotionEvent): Boolean {
                if (isLocked) return true
                controlsVisible = !controlsVisible
                val vis = if (controlsVisible) View.VISIBLE else View.GONE
                topBar.visibility = vis
                bottomBar.visibility = vis
                return true
            }

            override fun onScroll(
                e1: MotionEvent?,
                e2: MotionEvent,
                distanceX: Float,
                distanceY: Float
            ): Boolean {
                if (isLocked || e1 == null) return false
                val w = gestureSurface.width.coerceAtLeast(1)
                val h = gestureSurface.height.coerceAtLeast(1)
                if (abs(distanceX) > abs(distanceY)) {
                    val deltaMs = (-distanceX * 140).toLong()
                    val target = (player.currentPosition + deltaMs).coerceIn(0L, player.duration.coerceAtLeast(0L))
                    player.seekTo(target)
                    showHud(formatTime(target))
                } else if (e1.x < w / 2f) {
                    val lp = window.attributes
                    val base = if (lp.screenBrightness < 0f) 0.5f else lp.screenBrightness
                    val next = (base + distanceY / h).coerceIn(0.05f, 1f)
                    lp.screenBrightness = next
                    window.attributes = lp
                    showHud("${tr("Brightness", "السطوع")} ${(next * 100).toInt()}%")
                } else {
                    val max = audioManager.getStreamMaxVolume(AudioManager.STREAM_MUSIC).coerceAtLeast(1)
                    val cur = audioManager.getStreamVolume(AudioManager.STREAM_MUSIC)
                    val step = if (distanceY > 0) 1 else -1
                    val next = (cur + step).coerceIn(0, max)
                    audioManager.setStreamVolume(AudioManager.STREAM_MUSIC, next, 0)
                    showHud("${tr("Volume", "الصوت")} ${(next * 100) / max}%")
                }
                return true
            }
        })

        gestureSurface.setOnTouchListener { _, event ->
            detector.onTouchEvent(event)
            true
        }
    }

    private fun showHud(text: String) {
        gestureHud.text = text
        gestureHud.visibility = View.VISIBLE
        handler.removeCallbacks(hideHudRunnable)
        handler.postDelayed(hideHudRunnable, 900L)
    }

    private val hideHudRunnable = Runnable {
        gestureHud.visibility = View.GONE
    }

    private fun formatTime(ms: Long): String {
        val totalSec = (ms / 1000L).coerceAtLeast(0L)
        val mins = totalSec / 60L
        val secs = totalSec % 60L
        return String.format("%02d:%02d", mins, secs)
    }

    override fun onDestroy() {
        handler.removeCallbacksAndMessages(null)
        player.release()
        super.onDestroy()
    }
}
