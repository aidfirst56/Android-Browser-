package com.arabdev.foxstream

import android.app.Activity
import android.app.AlertDialog
import com.arabdev.foxstream.util.AppStrings
import org.mozilla.geckoview.GeckoResult
import org.mozilla.geckoview.GeckoRuntime
import org.mozilla.geckoview.WebExtension
import org.mozilla.geckoview.WebExtensionController

object ExtensionPromptHelper {

    fun attach(activity: Activity, runtime: GeckoRuntime, isAr: Boolean) {
        runtime.webExtensionController.promptDelegate =
            object : WebExtensionController.PromptDelegate {
                override fun onInstallPromptRequest(
                    extension: WebExtension,
                    permissions: Array<String>,
                    origins: Array<String>
                ): GeckoResult<WebExtension.PermissionPromptResponse> {
                    val result = GeckoResult<WebExtension.PermissionPromptResponse>()
                    activity.runOnUiThread {
                        if (activity.isFinishing || activity.isDestroyed) {
                            result.complete(WebExtension.PermissionPromptResponse(false, false))
                            return@runOnUiThread
                        }
                        val name = extension.metaData?.name ?: extension.id
                        val permsSummary = if (permissions.isEmpty() && origins.isEmpty()) {
                            AppStrings.t(
                                isAr,
                                "No special permissions requested.",
                                "لا تطلب الإضافة صلاحيات خاصة."
                            )
                        } else {
                            val list = (permissions.toList() + origins.toList()).take(8).joinToString("\n• ")
                            AppStrings.t(
                                isAr,
                                "Requested permissions:\n• $list",
                                "الصلاحيات المطلوبة:\n• $list"
                            )
                        }

                        AlertDialog.Builder(activity)
                            .setIcon(R.mipmap.ic_launcher)
                            .setTitle(AppStrings.t(isAr, "Install $name?", "تثبيت $name؟"))
                            .setMessage(permsSummary)
                            .setCancelable(false)
                            .setPositiveButton(AppStrings.t(isAr, "Install", "تثبيت")) { _, _ ->
                                result.complete(WebExtension.PermissionPromptResponse(true, true))
                            }
                            .setNegativeButton(AppStrings.t(isAr, "Cancel", "إلغاء")) { _, _ ->
                                result.complete(WebExtension.PermissionPromptResponse(false, false))
                            }
                            .show()
                    }
                    return result
                }
            }
    }
}
