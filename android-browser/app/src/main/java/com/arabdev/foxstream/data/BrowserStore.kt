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

    fun getBookmarks(): List<SavedLink> = readList("bookmarks")

    fun addBookmark(title: String, url: String) {
        if (url.isBlank() || url.startsWith("resource://")) return
        val current = getBookmarks().filterNot { it.url == url }.toMutableList()
        current.add(0, SavedLink(title.ifBlank { url }, url))
        writeList("bookmarks", current.take(40))
    }

    fun getHistory(): List<SavedLink> = readList("history")

    fun addHistory(title: String, url: String) {
        if (url.isBlank() || url.startsWith("resource://") || url == "about:blank") return
        val current = getHistory().filterNot { it.url == url }.toMutableList()
        current.add(0, SavedLink(title.ifBlank { url }, url))
        writeList("history", current.take(60))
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
