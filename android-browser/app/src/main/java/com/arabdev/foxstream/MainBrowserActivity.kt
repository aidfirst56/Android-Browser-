package com.arabdev.foxstream

import android.app.AlertDialog
import android.content.Intent
import android.content.res.ColorStateList
import android.graphics.Color
import android.os.Bundle
import android.view.KeyEvent
import android.view.View
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputMethodManager
import android.widget.Button
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.ImageButton
import android.widget.LinearLayout
import android.widget.PopupMenu
import android.widget.ProgressBar
import android.widget.TextView
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.widget.ImageViewCompat
import com.arabdev.foxstream.data.BrowserStore
import org.json.JSONObject
import org.mozilla.geckoview.GeckoResult
import org.mozilla.geckoview.GeckoRuntime
import org.mozilla.geckoview.GeckoSession
import org.mozilla.geckoview.GeckoSessionSettings
import org.mozilla.geckoview.GeckoView
import org.mozilla.geckoview.WebExtension
import org.mozilla.geckoview.WebResponse
import java.net.URLEncoder

data class BrowserTab(
    val id: Long,
    val session: GeckoSession,
    val isPrivate: Boolean,
    var title: String = "الصفحة الرئيسية",
    var url: String = MainBrowserActivity.HOME_URL,
    var canGoBack: Boolean = false,
    var canGoForward: Boolean = false,
    var desktopMode: Boolean = false,
    var detectedVideoUrl: String? = null
)

class MainBrowserActivity : AppCompatActivity() {

    companion object {
        const val HOME_URL = "resource://android/assets/home.html"
    }

    private lateinit var geckoView: GeckoView
    private lateinit var progressBar: ProgressBar
    private lateinit var bottomToolbar: LinearLayout
    private lateinit var urlBar: EditText
    private lateinit var btnShield: ImageButton
    private lateinit var btnBack: ImageButton
    private lateinit var btnForward: ImageButton
    private lateinit var btnRefresh: ImageButton
    private lateinit var btnHome: ImageButton
    private lateinit var btnDownloads: ImageButton
    private lateinit var btnTabs: FrameLayout
    private lateinit var tabsCountText: TextView
    private lateinit var btnMenu: ImageButton
    private lateinit var videoSnifferFab: Button

    private lateinit var runtime: GeckoRuntime
    private lateinit var store: BrowserStore

    private val tabs = mutableListOf<BrowserTab>()
    private var activeTabIndex = 0
    private var nextTabId = 1L
    private var snifferExtension: WebExtension? = null

    private fun currentTab(): BrowserTab = tabs[activeTabIndex]

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        val rootContainer = findViewById<LinearLayout>(R.id.rootContainer)
        ViewCompat.setOnApplyWindowInsetsListener(rootContainer) { v, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.ime())
            v.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            insets
        }

        store = BrowserStore(this)
        runtime = GeckoRuntimeProvider.get(this)

        bindViews()
        installBuiltInSniffer()
        setupListeners()
        setupBackNavigation()

        createTab(url = HOME_URL, isPrivate = false, switchTo = true)
    }

    private fun bindViews() {
        geckoView = findViewById(R.id.geckoView)
        progressBar = findViewById(R.id.pageProgressBar)
        bottomToolbar = findViewById(R.id.bottomToolbar)
        urlBar = findViewById(R.id.urlBar)
        btnShield = findViewById(R.id.btnShield)
        btnBack = findViewById(R.id.btnBack)
        btnForward = findViewById(R.id.btnForward)
        btnRefresh = findViewById(R.id.btnRefresh)
        btnHome = findViewById(R.id.btnHome)
        btnDownloads = findViewById(R.id.btnDownloads)
        btnTabs = findViewById(R.id.btnTabs)
        tabsCountText = findViewById(R.id.tabsCountText)
        btnMenu = findViewById(R.id.btnMenu)
        videoSnifferFab = findViewById(R.id.videoSnifferFab)
    }

    private fun installBuiltInSniffer() {
        runtime.webExtensionController
            .ensureBuiltIn(
                "resource://android/assets/extensions/video_sniffer/",
                "sniffer@com.arabdev.foxstream"
            )
            .accept(
                { extension ->
                    snifferExtension = extension
                    tabs.forEach { attachSnifferDelegate(it) }
                },
                { error -> error?.printStackTrace() }
            )
    }

    private fun attachSnifferDelegate(tab: BrowserTab) {
        val ext = snifferExtension ?: return
        tab.session.webExtensionController.setMessageDelegate(
            ext,
            object : WebExtension.MessageDelegate {
                override fun onMessage(
                    nativeApp: String,
                    message: Any,
                    sender: WebExtension.MessageSender
                ): GeckoResult<Any>? {
                    val videoUrl = when (message) {
                        is JSONObject -> message.optString("url")
                        is Map<*, *> -> message["url"]?.toString()
                        else -> null
                    }
                    if (!videoUrl.isNullOrBlank() && videoUrl.startsWith("http")) {
                        runOnUiThread {
                            tab.detectedVideoUrl = videoUrl
                            if (tab == currentTab()) {
                                videoSnifferFab.visibility = View.VISIBLE
                            }
                        }
                    }
                    return null
                }
            },
            "foxstreamNative"
        )
    }

    private fun setupListeners() {
        urlBar.setOnEditorActionListener { _, actionId, event ->
            val isGo = actionId == EditorInfo.IME_ACTION_GO ||
                actionId == EditorInfo.IME_ACTION_SEARCH ||
                actionId == EditorInfo.IME_ACTION_DONE ||
                (event != null && event.keyCode == KeyEvent.KEYCODE_ENTER && event.action == KeyEvent.ACTION_DOWN)
            if (isGo) {
                val input = urlBar.text.toString().trim()
                navigate(input)
                hideKeyboard()
                urlBar.clearFocus()
                true
            } else {
                false
            }
        }

        urlBar.setOnFocusChangeListener { _, hasFocus ->
            if (hasFocus && urlBar.text.toString().startsWith("resource://")) {
                urlBar.setText("")
            }
        }

        btnShield.setOnClickListener { showPrivacyDialog() }
        btnBack.setOnClickListener { if (currentTab().canGoBack) currentTab().session.goBack() }
        btnForward.setOnClickListener { if (currentTab().canGoForward) currentTab().session.goForward() }
        btnRefresh.setOnClickListener { currentTab().session.reload() }
        btnHome.setOnClickListener { loadUrlInTab(currentTab(), HOME_URL) }
        btnDownloads.setOnClickListener {
            startActivity(Intent(this, DownloadsActivity::class.java))
        }
        btnTabs.setOnClickListener { showTabsDialog() }
        btnMenu.setOnClickListener { showBrowserMenu(it) }

        videoSnifferFab.setOnClickListener {
            val videoUrl = currentTab().detectedVideoUrl ?: return@setOnClickListener
            showVideoActionDialog(videoUrl, currentTab().title)
        }
    }

    private fun setupBackNavigation() {
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (tabs.isNotEmpty() && currentTab().canGoBack) {
                    currentTab().session.goBack()
                } else {
                    isEnabled = false
                    onBackPressedDispatcher.onBackPressed()
                }
            }
        })
    }

    private fun createTab(url: String, isPrivate: Boolean, switchTo: Boolean): BrowserTab {
        val settings = GeckoSessionSettings.Builder()
            .usePrivateMode(isPrivate)
            .build()
        val session = GeckoSession(settings)
        val tab = BrowserTab(
            id = nextTabId++,
            session = session,
            isPrivate = isPrivate,
            url = url,
            title = if (isPrivate) "تبويب خاص" else "الصفحة الرئيسية"
        )

        session.navigationDelegate = object : GeckoSession.NavigationDelegate {
            override fun onLocationChange(
                session: GeckoSession,
                url: String?,
                perms: MutableList<GeckoSession.PermissionDelegate.ContentPermission>,
                hasUserGesture: Boolean
            ) {
                if (url == null) return
                tab.url = url
                tab.detectedVideoUrl = if (isDirectVideoUrl(url)) url else null
                if (!tab.isPrivate && !url.startsWith("resource://")) {
                    store.addHistory(tab.title, url)
                }
                if (tabs.isNotEmpty() && tab == currentTab()) {
                    runOnUiThread { syncToolbarUi() }
                }
            }

            override fun onCanGoBack(session: GeckoSession, canGoBack: Boolean) {
                tab.canGoBack = canGoBack
                if (tab == currentTab()) runOnUiThread { syncToolbarUi() }
            }

            override fun onCanGoForward(session: GeckoSession, canGoForward: Boolean) {
                tab.canGoForward = canGoForward
                if (tab == currentTab()) runOnUiThread { syncToolbarUi() }
            }
        }

        session.progressDelegate = object : GeckoSession.ProgressDelegate {
            override fun onPageStart(session: GeckoSession, url: String) {
                if (tab == currentTab()) {
                    runOnUiThread {
                        progressBar.visibility = View.VISIBLE
                        progressBar.progress = 10
                    }
                }
            }

            override fun onProgressChange(session: GeckoSession, progress: Int) {
                if (tab == currentTab()) {
                    runOnUiThread {
                        progressBar.visibility = if (progress in 1..99) View.VISIBLE else View.GONE
                        progressBar.progress = progress
                    }
                }
            }

            override fun onPageStop(session: GeckoSession, success: Boolean) {
                if (tab == currentTab()) {
                    runOnUiThread { progressBar.visibility = View.GONE }
                }
            }
        }

        session.contentDelegate = object : GeckoSession.ContentDelegate {
            override fun onTitleChange(session: GeckoSession, title: String?) {
                if (!title.isNullOrBlank()) {
                    tab.title = title
                }
            }

            override fun onExternalResponse(session: GeckoSession, response: WebResponse) {
                val downloadUrl = response.uri
                runOnUiThread {
                    if (isDirectVideoUrl(downloadUrl)) {
                        showVideoActionDialog(downloadUrl, tab.title)
                    } else {
                        openDownloader(downloadUrl)
                    }
                }
            }
        }

        session.contentBlockingDelegate = object : org.mozilla.geckoview.ContentBlocking.Delegate {
            override fun onContentBlocked(
                session: GeckoSession,
                event: org.mozilla.geckoview.ContentBlocking.BlockEvent
            ) {
                store.trackersBlockedTotal += 1
            }
        }

        session.open(runtime)
        attachSnifferDelegate(tab)
        tabs.add(tab)

        if (switchTo) {
            switchToTab(tabs.lastIndex)
        } else {
            updateTabsBadge()
        }

        loadUrlInTab(tab, url)
        return tab
    }

    private fun switchToTab(index: Int) {
        if (index !in tabs.indices) return
        activeTabIndex = index
        geckoView.setSession(currentTab().session)
        syncToolbarUi()
    }

    private fun closeTab(index: Int) {
        if (tabs.size <= 1) {
            loadUrlInTab(tabs[0], HOME_URL)
            return
        }
        val removed = tabs.removeAt(index)
        removed.session.close()
        activeTabIndex = activeTabIndex.coerceAtMost(tabs.lastIndex)
        geckoView.setSession(currentTab().session)
        syncToolbarUi()
    }

    private fun navigate(rawInput: String) {
        val trimmed = rawInput.trim()
        if (trimmed.isEmpty()) return
        val target = when {
            trimmed.startsWith("http://") || trimmed.startsWith("https://") || trimmed.startsWith("resource://") -> trimmed
            trimmed.contains(".") && !trimmed.contains(" ") -> "https://$trimmed"
            else -> "https://duckduckgo.com/?q=${URLEncoder.encode(trimmed, "UTF-8")}"
        }
        loadUrlInTab(currentTab(), target)
    }

    private fun loadUrlInTab(tab: BrowserTab, url: String) {
        tab.url = url
        tab.detectedVideoUrl = if (isDirectVideoUrl(url)) url else null
        tab.session.loadUri(url)
        if (tab == currentTab()) syncToolbarUi()
    }

    private fun syncToolbarUi() {
        val tab = currentTab()
        val displayUrl = if (tab.url.startsWith("resource://")) "" else tab.url
        if (!urlBar.hasFocus()) {
            urlBar.setText(displayUrl)
        }
        btnBack.isEnabled = tab.canGoBack
        btnBack.alpha = if (tab.canGoBack) 1.0f else 0.35f
        btnForward.isEnabled = tab.canGoForward
        btnForward.alpha = if (tab.canGoForward) 1.0f else 0.35f

        videoSnifferFab.visibility = if (tab.detectedVideoUrl != null) View.VISIBLE else View.GONE
        updateTabsBadge()

        if (tab.isPrivate) {
            val whiteTint = ColorStateList.valueOf(Color.WHITE)
            bottomToolbar.setBackgroundColor(ContextCompat.getColor(this, R.color.surface_private))
            urlBar.backgroundTintList = ColorStateList.valueOf(ContextCompat.getColor(this, R.color.surface_private_bar))
            urlBar.setTextColor(Color.WHITE)
            urlBar.setHintTextColor(ContextCompat.getColor(this, R.color.private_violet))
            tabsCountText.setTextColor(Color.WHITE)
            (tabsCountText.background.mutate() as? android.graphics.drawable.GradientDrawable)
                ?.setStroke((2 * resources.displayMetrics.density).toInt(), Color.WHITE)
            ImageViewCompat.setImageTintList(btnShield, ColorStateList.valueOf(ContextCompat.getColor(this, R.color.private_violet)))
            listOf(btnBack, btnForward, btnRefresh, btnHome, btnDownloads, btnMenu).forEach {
                ImageViewCompat.setImageTintList(it, whiteTint)
            }
        } else {
            val primaryColor = ContextCompat.getColor(this, R.color.text_primary)
            val primaryTint = ColorStateList.valueOf(primaryColor)
            bottomToolbar.setBackgroundColor(ContextCompat.getColor(this, R.color.surface_toolbar))
            urlBar.backgroundTintList = ColorStateList.valueOf(ContextCompat.getColor(this, R.color.surface_url_bar))
            urlBar.setTextColor(primaryColor)
            urlBar.setHintTextColor(ContextCompat.getColor(this, R.color.text_secondary))
            tabsCountText.setTextColor(primaryColor)
            (tabsCountText.background.mutate() as? android.graphics.drawable.GradientDrawable)
                ?.setStroke((2 * resources.displayMetrics.density).toInt(), primaryColor)
            ImageViewCompat.setImageTintList(btnShield, ColorStateList.valueOf(ContextCompat.getColor(this, R.color.shield_emerald)))
            listOf(btnBack, btnForward, btnRefresh, btnHome, btnDownloads, btnMenu).forEach {
                ImageViewCompat.setImageTintList(it, primaryTint)
            }
        }
    }

    private fun updateTabsBadge() {
        tabsCountText.text = tabs.size.toString()
    }

    private fun showPrivacyDialog() {
        val labels = arrayOf(
            "حماية صارمة من التتبع: ${if (store.strictProtection) "مفعّلة" else "معطّلة"}",
            "وضع HTTPS فقط: ${if (store.httpsOnly) "مفعّل" else "معطّل"}",
            "المتتبعات المحجوبة حتى الآن: ${store.trackersBlockedTotal}",
            "فتح تبويب خاص جديد"
        )
        AlertDialog.Builder(this)
            .setTitle("درع الخصوصية")
            .setItems(labels) { _, which ->
                when (which) {
                    0 -> {
                        store.strictProtection = !store.strictProtection
                        Toast.makeText(this, "سيُطبق التغيير عند إعادة فتح التطبيق", Toast.LENGTH_SHORT).show()
                    }
                    1 -> {
                        store.httpsOnly = !store.httpsOnly
                        Toast.makeText(this, "سيُطبق التغيير عند إعادة فتح التطبيق", Toast.LENGTH_SHORT).show()
                    }
                    3 -> createTab(HOME_URL, isPrivate = true, switchTo = true)
                }
            }
            .setPositiveButton("إغلاق", null)
            .show()
    }

    private fun showTabsDialog() {
        val items = tabs.mapIndexed { idx, tab ->
            val mark = if (idx == activeTabIndex) "● " else ""
            val priv = if (tab.isPrivate) " [خاص]" else ""
            "$mark${tab.title}$priv"
        }.toTypedArray()

        AlertDialog.Builder(this)
            .setTitle("التبويبات المفتوحة (${tabs.size})")
            .setItems(items) { _, which -> switchToTab(which) }
            .setPositiveButton("تبويب جديد") { _, _ ->
                createTab(HOME_URL, isPrivate = false, switchTo = true)
            }
            .setNeutralButton("تبويب خاص") { _, _ ->
                createTab(HOME_URL, isPrivate = true, switchTo = true)
            }
            .setNegativeButton("إغلاق الحالي") { _, _ -> closeTab(activeTabIndex) }
            .show()
    }

    private fun showBrowserMenu(anchor: View) {
        val menu = PopupMenu(this, anchor)
        menu.menu.add(0, 1, 0, "تبويب جديد")
        menu.menu.add(0, 2, 1, "تبويب خاص جديد")
        menu.menu.add(0, 3, 2, "الإضافات")
        menu.menu.add(0, 4, 3, "التنزيلات السريعة")
        menu.menu.add(0, 5, 4, "مشغل الفيديو")
        menu.menu.add(0, 6, 5, "إضافة للمفضلة")
        menu.menu.add(0, 7, 6, "المفضلة")
        menu.menu.add(0, 8, 7, "السجل")
        menu.menu.add(0, 9, 8, if (currentTab().desktopMode) "وضع الجوال" else "وضع سطح المكتب")

        menu.setOnMenuItemClickListener { item ->
            when (item.itemId) {
                1 -> createTab(HOME_URL, isPrivate = false, switchTo = true)
                2 -> createTab(HOME_URL, isPrivate = true, switchTo = true)
                3 -> startActivity(Intent(this, ExtensionsActivity::class.java))
                4 -> startActivity(Intent(this, DownloadsActivity::class.java))
                5 -> openVideoPlayer(currentTab().detectedVideoUrl ?: "", currentTab().title)
                6 -> {
                    store.addBookmark(currentTab().title, currentTab().url)
                    Toast.makeText(this, "تم الحفظ في المفضلة", Toast.LENGTH_SHORT).show()
                }
                7 -> showSavedListDialog("المفضلة", store.getBookmarks())
                8 -> showSavedListDialog("سجل التصفح", store.getHistory(), allowClear = true)
                9 -> {
                    val tab = currentTab()
                    tab.desktopMode = !tab.desktopMode
                    tab.session.settings.userAgentMode =
                        if (tab.desktopMode) GeckoSessionSettings.USER_AGENT_MODE_DESKTOP
                        else GeckoSessionSettings.USER_AGENT_MODE_MOBILE
                    tab.session.reload()
                }
            }
            true
        }
        menu.show()
    }

    private fun showSavedListDialog(
        title: String,
        items: List<com.arabdev.foxstream.data.SavedLink>,
        allowClear: Boolean = false
    ) {
        if (items.isEmpty()) {
            AlertDialog.Builder(this)
                .setTitle(title)
                .setMessage("لا توجد عناصر محفوظة حتى الآن.")
                .setPositiveButton("موافق", null)
                .show()
            return
        }
        val names = items.map { it.title }.toTypedArray()
        val builder = AlertDialog.Builder(this)
            .setTitle(title)
            .setItems(names) { _, which -> loadUrlInTab(currentTab(), items[which].url) }
            .setPositiveButton("إغلاق", null)
        if (allowClear) {
            builder.setNegativeButton("مسح السجل") { _, _ ->
                store.clearHistory()
                Toast.makeText(this, "تم مسح السجل", Toast.LENGTH_SHORT).show()
            }
        }
        builder.show()
    }

    private fun showVideoActionDialog(videoUrl: String, title: String) {
        AlertDialog.Builder(this)
            .setTitle("تم اكتشاف فيديو")
            .setMessage(videoUrl)
            .setPositiveButton("تشغيل في مشغل الفيديو") { _, _ ->
                openVideoPlayer(videoUrl, title)
            }
            .setNeutralButton("تحميل سريع") { _, _ ->
                openDownloader(videoUrl)
            }
            .setNegativeButton("إلغاء", null)
            .show()
    }

    private fun openVideoPlayer(videoUrl: String, title: String) {
        if (videoUrl.isBlank()) {
            Toast.makeText(this, "افتح صفحة تحتوي على فيديو أو الصق الرابط في التنزيلات", Toast.LENGTH_LONG).show()
            return
        }
        val intent = Intent(this, UCVideoPlayerActivity::class.java).apply {
            putExtra("video_url", videoUrl)
            putExtra("video_title", title)
        }
        startActivity(intent)
    }

    private fun openDownloader(url: String) {
        val intent = Intent(this, DownloadsActivity::class.java).apply {
            putExtra("download_url", url)
        }
        startActivity(intent)
    }

    private fun isDirectVideoUrl(url: String): Boolean {
        val clean = url.lowercase().substringBefore('?')
        return clean.endsWith(".mp4") || clean.endsWith(".m3u8") || clean.endsWith(".webm") || clean.endsWith(".mkv")
    }

    private fun hideKeyboard() {
        val imm = getSystemService(INPUT_METHOD_SERVICE) as InputMethodManager
        imm.hideSoftInputFromWindow(urlBar.windowToken, 0)
    }

    override fun onDestroy() {
        tabs.forEach { it.session.close() }
        super.onDestroy()
    }
}
