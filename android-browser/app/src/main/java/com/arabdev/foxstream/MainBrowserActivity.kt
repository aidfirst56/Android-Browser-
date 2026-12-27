package com.arabdev.foxstream

import android.os.Bundle
import androidx.appcompat.app.AppCompatActivity
import com.arabdev.foxstream.downloader.MultiThreadDownloader
import com.arabdev.foxstream.privacy.PrivacyShieldManager
import org.mozilla.geckoview.GeckoResult
import org.mozilla.geckoview.GeckoRuntime
import org.mozilla.geckoview.GeckoRuntimeSettings
import org.mozilla.geckoview.GeckoSession
import org.mozilla.geckoview.GeckoView
import org.mozilla.geckoview.WebExtension

class MainBrowserActivity : AppCompatActivity() {

    private lateinit var geckoView: GeckoView
    private lateinit var runtime: GeckoRuntime
    private lateinit var session: GeckoSession
    private lateinit var privacyShield: PrivacyShieldManager
    private lateinit var downloader: MultiThreadDownloader

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        geckoView = GeckoView(this)
        setContentView(geckoView)

        privacyShield = PrivacyShieldManager()
        downloader = MultiThreadDownloader(
            defaultThreads = 8,
            outputDir = getExternalFilesDir("Downloads") ?: filesDir
        )

        val settingsBuilder = GeckoRuntimeSettings.Builder()
            .javaScriptEnabled(true)
            .consoleOutput(false)

        privacyShield.applyTo(settingsBuilder)
        runtime = GeckoRuntime.create(this, settingsBuilder.build())

        runtime.webExtensionController
            .ensureBuiltIn(
                "resource://android/assets/extensions/video_sniffer/",
                "sniffer@com.arabdev.foxstream"
            )
            .accept(
                { extension -> attachNativeBridge(extension) },
                { error -> error?.printStackTrace() }
            )

        session = GeckoSession()
        session.open(runtime)
        geckoView.setSession(session)
        session.loadUri("https://www.mozilla.org")
    }

    private fun attachNativeBridge(extension: WebExtension?) {
        extension ?: return
        session.webExtensionController.setMessageDelegate(
            extension,
            object : WebExtension.MessageDelegate {
                override fun onMessage(
                    nativeApp: String,
                    message: Any,
                    sender: WebExtension.MessageSender
                ): GeckoResult<Any>? {
                    return null
                }
            },
            "foxstreamNative"
        )
    }

    override fun onDestroy() {
        session.close()
        super.onDestroy()
    }
}
