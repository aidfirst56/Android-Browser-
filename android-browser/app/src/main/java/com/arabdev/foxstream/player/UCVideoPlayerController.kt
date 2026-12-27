package com.arabdev.foxstream.player

import android.annotation.SuppressLint
import android.content.Context
import android.media.AudioManager
import android.view.GestureDetector
import android.view.MotionEvent
import android.view.Window
import androidx.media3.common.MediaItem
import androidx.media3.common.PlaybackParameters
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.ui.AspectRatioFrameLayout
import androidx.media3.ui.PlayerView
import kotlin.math.abs

class UCVideoPlayerController(
    private val context: Context,
    private val window: Window,
    private val playerView: PlayerView
) {
    private val player: ExoPlayer = ExoPlayer.Builder(context).build()
    private val audioManager = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
    private var isLocked = false

    init {
        playerView.player = player
        attachGestures()
    }

    fun playStream(url: String, speed: Float = 1.0f) {
        player.setMediaItem(MediaItem.fromUri(url))
        player.playbackParameters = PlaybackParameters(speed)
        player.prepare()
        player.playWhenReady = true
    }

    fun setAspectMode(mode: String) {
        playerView.resizeMode = when (mode) {
            "fill" -> AspectRatioFrameLayout.RESIZE_MODE_ZOOM
            "stretch" -> AspectRatioFrameLayout.RESIZE_MODE_FILL
            else -> AspectRatioFrameLayout.RESIZE_MODE_FIT
        }
    }

    fun setLocked(locked: Boolean) {
        isLocked = locked
    }

    @SuppressLint("ClickableViewAccessibility")
    private fun attachGestures() {
        val detector = GestureDetector(context, object : GestureDetector.SimpleOnGestureListener() {
            override fun onScroll(
                e1: MotionEvent?,
                e2: MotionEvent,
                distanceX: Float,
                distanceY: Float
            ): Boolean {
                if (isLocked || e1 == null) return false
                if (abs(distanceX) > abs(distanceY)) {
                    val deltaMs = (-distanceX * 120).toLong()
                    player.seekTo((player.currentPosition + deltaMs).coerceAtLeast(0L))
                } else if (e1.x < playerView.width / 2f) {
                    val lp = window.attributes
                    val next = (lp.screenBrightness + distanceY / playerView.height).coerceIn(0.05f, 1f)
                    lp.screenBrightness = next
                    window.attributes = lp
                } else {
                    val max = audioManager.getStreamMaxVolume(AudioManager.STREAM_MUSIC)
                    val cur = audioManager.getStreamVolume(AudioManager.STREAM_MUSIC)
                    val step = if (distanceY > 0) 1 else -1
                    audioManager.setStreamVolume(
                        AudioManager.STREAM_MUSIC,
                        (cur + step).coerceIn(0, max),
                        0
                    )
                }
                return true
            }
        })

        playerView.setOnTouchListener { _, event ->
            detector.onTouchEvent(event)
            true
        }
    }

    fun release() {
        player.release()
    }
}
