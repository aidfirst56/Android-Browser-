package com.arabdev.foxstream.privacy

import org.mozilla.geckoview.ContentBlocking
import org.mozilla.geckoview.GeckoRuntimeSettings

class PrivacyShieldManager {

    fun applyTo(settings: GeckoRuntimeSettings.Builder) {
        val cbSettings = ContentBlocking.Settings.Builder()
            .antiTracking(ContentBlocking.AntiTracking.STRICT)
            .safeBrowsing(ContentBlocking.SafeBrowsing.DEFAULT)
            .cookieBehavior(ContentBlocking.CookieBehavior.ACCEPT_FIRST_PARTY_AND_ISOLATE_OTHERS)
            .enhancedTrackingProtectionLevel(ContentBlocking.EtpLevel.STRICT)
            .build()

        settings
            .contentBlocking(cbSettings)
            .allowInsecureConnections(GeckoRuntimeSettings.HTTPS_ONLY)
    }
}
