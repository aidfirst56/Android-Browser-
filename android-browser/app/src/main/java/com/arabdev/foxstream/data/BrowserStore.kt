package com.arabdev.foxstream.data

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

data class SavedLink(
    val title: String,
    val url: String
)

class BrowserStore(context: Context) {

    private val prefs = context.getSharedPreferences("foxstream_prefs", Context.MODE_PRIVATE)

    var language: String
        get() = prefs.getString("app_language", "en") ?: "en"
        set(value) = prefs.edit().putString("app_language", if (value == "ar") "ar" else "en").apply()

    val isArabic: Boolean
        get() = language == "ar"

    var searchEngine: String
        get() = prefs.getString("search_engine", "duckduckgo") ?: "duckduckgo"
        set(value) = prefs.edit().putString("search_engine", value).apply()

    var strictProtection: Boolean
        get() = prefs.getBoolean("strict_protection", true)
        set(value) = prefs.edit().putBoolean("strict_protection", value).apply()

    var httpsOnly: Boolean
        get() = prefs.getBoolean("https_only", false)
        set(value) = prefs.edit().putBoolean("https_only", value).apply()

    var defaultThreads: Int
        get() = prefs.getInt("default_threads", 8)
        set(value) = prefs.edit().putInt("default_threads", value).apply()

    var trackersBlockedTotal: Int
        get() = prefs.getInt("trackers_blocked", 0)
        set(value) = prefs.edit().putInt("trackers_blocked", value).apply()

    fun getSearchUrl(encodedQuery: String): String {
        return when (searchEngine) {
            "google" -> "https://www.google.com/search?q=$encodedQuery"
            "bing" -> "https://www.bing.com/search?q=$encodedQuery"
            else -> "https://duckduckgo.com/?q=$encodedQuery"
        }
    }

    fun getSearchBaseUrl(): String {
        return when (searchEngine) {
            "google" -> "https://www.google.com/search?q="
            "bing" -> "https://www.bing.com/search?q="
            else -> "https://duckduckgo.com/?q="
        }
    }

    fun getSearchEngineLabel(): String {
        return when (searchEngine) {
            "google" -> "Google"
            "bing" -> "Bing"
            else -> "DuckDuckGo"
        }
    }

    fun getSpeedDial(): List<SavedLink> {
        val raw = prefs.getString("speed_dial", null)
        if (raw == null) return defaultSpeedDial()
        val parsed = readList("speed_dial")
        return if (parsed.isEmpty()) defaultSpeedDial() else parsed
    }

    fun addSpeedDial(title: String, url: String) {
        if (url.isBlank() || url.startsWith("resource://") || url.startsWith("about:") || url.startsWith("data:")) return
        val current = getSpeedDial().filterNot { it.url == url }.toMutableList()
        current.add(SavedLink(title.ifBlank { url }.take(28), url))
        writeList("speed_dial", current.take(24))
    }

    fun removeSpeedDial(url: String) {
        val updated = getSpeedDial().filterNot { it.url == url }
        writeList("speed_dial", updated)
    }

    fun resetSpeedDial() {
        prefs.edit().remove("speed_dial").apply()
    }

    private fun defaultSpeedDial(): List<SavedLink> {
        val addonsUrl = if (isArabic) {
            "https://addons.mozilla.org/ar/android/"
        } else {
            "https://addons.mozilla.org/en-US/android/"
        }
        return listOf(
            SavedLink("Google", "https://www.google.com"),
            SavedLink("YouTube", "https://m.youtube.com"),
            SavedLink("Wikipedia", "https://www.wikipedia.org"),
            SavedLink("GitHub", "https://github.com"),
            SavedLink(if (isArabic) "إضافات فايرفوكس" else "Add-ons", addonsUrl),
            SavedLink("DuckDuckGo", "https://duckduckgo.com")
        )
    }

    fun getBookmarks(): List<SavedLink> = readList("bookmarks")

    fun addBookmark(title: String, url: String) {
        if (url.isBlank() || url.startsWith("resource://") || url.startsWith("about:") || url.startsWith("data:")) return
        val current = getBookmarks().filterNot { it.url == url }.toMutableList()
        current.add(0, SavedLink(title.ifBlank { url }, url))
        writeList("bookmarks", current.take(60))
    }

    fun removeBookmark(url: String) {
        writeList("bookmarks", getBookmarks().filterNot { it.url == url })
    }

    fun getHistory(): List<SavedLink> = readList("history")

    fun addHistory(title: String, url: String) {
        if (url.isBlank() || url.startsWith("resource://") || url.startsWith("about:") || url.startsWith("data:")) return
        val current = getHistory().filterNot { it.url == url }.toMutableList()
        current.add(0, SavedLink(title.ifBlank { url }, url))
        writeList("history", current.take(80))
    }

    fun clearHistory() {
        prefs.edit().remove("history").apply()
    }

    private fun readList(key: String): List<SavedLink> {
        val raw = prefs.getString(key, null) ?: return emptyList()
        return try {
            val arr = JSONArray(raw)
            buildList {
                for (i in 0 until arr.length()) {
                    val obj = arr.getJSONObject(i)
                    add(SavedLink(obj.optString("title"), obj.optString("url")))
                }
            }
        } catch (_: Exception) {
            emptyList()
        }
    }

    private fun writeList(key: String, list: List<SavedLink>) {
        val arr = JSONArray()
        for (item in list) {
            val obj = JSONObject()
            obj.put("title", item.title)
            obj.put("url", item.url)
            arr.put(obj)
        }
        prefs.edit().putString(key, arr.toString()).apply()
    }
}
