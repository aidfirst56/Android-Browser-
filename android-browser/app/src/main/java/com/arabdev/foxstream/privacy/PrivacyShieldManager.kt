package com.arabdev.foxstream.privacy

import org.mozilla.geckoview.ContentBlocking
import org.mozilla.geckoview.GeckoRuntimeSettings

class PrivacyShieldManager {

    fun apply(
        settings: GeckoRuntimeSettings.Builder,
        strict: Boolean = true,
        httpsOnly: Boolean = true
    ) {
        val cbSettings = ContentBlocking.Settings.Builder()
            .antiTracking(
                if (strict) ContentBlocking.AntiTracking.STRICT
                else ContentBlocking.AntiTracking.DEFAULT
            )
            .safeBrowsing(ContentBlocking.SafeBrowsing.DEFAULT)
            .cookieBehavior(
                if (strict) ContentBlocking.CookieBehavior.ACCEPT_FIRST_PARTY_AND_ISOLATE_OTHERS
                else ContentBlocking.CookieBehavior.ACCEPT_NON_TRACKERS
            )
            .enhancedTrackingProtectionLevel(
                if (strict) ContentBlocking.EtpLevel.STRICT
                else ContentBlocking.EtpLevel.DEFAULT
            )
            .build()

        settings
            .contentBlocking(cbSettings)
            .allowInsecureConnections(
                if (httpsOnly) GeckoRuntimeSettings.HTTPS_ONLY
                else GeckoRuntimeSettings.ALLOW_ALL
            )
    }
}
