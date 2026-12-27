package com.arabdev.foxstream

import android.content.Context
import com.arabdev.foxstream.data.BrowserStore
import com.arabdev.foxstream.privacy.PrivacyShieldManager
import org.mozilla.geckoview.GeckoRuntime
import org.mozilla.geckoview.GeckoRuntimeSettings

object GeckoRuntimeProvider {

    @Volatile
    private var instance: GeckoRuntime? = null
    private val privacyShield = PrivacyShieldManager()

    fun get(context: Context): GeckoRuntime {
        instance?.let { return it }
        synchronized(this) {
            instance?.let { return it }
            val store = BrowserStore(context.applicationContext)
            val builder = GeckoRuntimeSettings.Builder()
                .javaScriptEnabled(true)
                .consoleOutput(false)
            privacyShield.apply(
                settings = builder,
                strict = store.strictProtection,
                httpsOnly = store.httpsOnly
            )
            val created = GeckoRuntime.create(context.applicationContext, builder.build())
            instance = created
            return created
        }
    }
}
