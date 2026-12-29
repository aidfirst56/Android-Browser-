package com.arabdev.foxstream

import android.app.AlertDialog
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Intent
import android.content.res.ColorStateList
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Bundle
import android.text.TextUtils
import android.view.Gravity
import android.view.KeyEvent
import android.view.View
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputMethodManager
import android.widget.Button
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.ImageButton
import android.widget.ImageView
import android.widget.LinearLayout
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
import com.arabdev.foxstream.data.SavedLink
import com.arabdev.foxstream.util.AppStrings
import com.google.android.material.bottomsheet.BottomSheetBehavior
import com.google.android.material.bottomsheet.BottomSheetDialog
import org.json.JSONObject
import org.mozilla.geckoview.AllowOrDeny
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
    var title: String = "Start Page",
    var url: String = MainBrowserActivity.HOME_URL,
    var canGoBack: Boolean = false,
    var canGoForward: Boolean = false,
    var desktopMode: Boolean = false,
    var detectedVideoUrl: String? = null
)

class MainBrowserActivity : AppCompatActivity() {

    companion object {
        const val HOME_URL = "about:foxstream-home"
        private const val AMO_EN_URL = "https://addons.mozilla.org/en-US/android/"
        private const val AMO_AR_URL = "https://addons.mozilla.org/ar/android/"
    }

    private lateinit var rootContainer: LinearLayout
    private lateinit var topToolbar: LinearLayout
    private lateinit var bottomToolbar: LinearLayout
    private lateinit var geckoView: GeckoView
    private lateinit var progressBar: ProgressBar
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

    private val isAr: Boolean
        get() = store.isArabic

    private fun tr(en: String, ar: String): String = AppStrings.t(isAr, en, ar)

    private fun currentTab(): BrowserTab = tabs[activeTabIndex]

    private fun addonsStoreUrl(): String = if (isAr) AMO_AR_URL else AMO_EN_URL

    private fun isHomeUrl(url: String): Boolean =
        url == HOME_URL || url.startsWith("resource://android/assets/home.html") || url.startsWith("data:text/html")

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        store = BrowserStore(this)
        runtime = GeckoRuntimeProvider.get(this)
        ExtensionPromptHelper.attach(this, runtime, isAr)

        bindViews()

        ViewCompat.setOnApplyWindowInsetsListener(rootContainer) { v, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.ime())
            v.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            insets
        }

        applyLanguageLayout()
        installBuiltInSniffer()
        setupListeners()
        setupBackNavigation()

        val initialUrl = intent?.getStringExtra("open_url")
        if (!initialUrl.isNullOrBlank() && initialUrl.startsWith("http")) {
            createTab(url = initialUrl, isPrivate = false, switchTo = true)
        } else {
            createTab(url = HOME_URL, isPrivate = false, switchTo = true)
        }
    }

    override fun onResume() {
        super.onResume()
        ExtensionPromptHelper.attach(this, runtime, isAr)
        if (tabs.isNotEmpty()) {
            currentTab().session.setActive(true)
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        val openUrl = intent.getStringExtra("open_url")
        if (!openUrl.isNullOrBlank() && openUrl.startsWith("http") && tabs.isNotEmpty()) {
            loadUrlInTab(currentTab(), openUrl)
        }
    }

    private fun bindViews() {
        rootContainer = findViewById(R.id.rootContainer)
        topToolbar = findViewById(R.id.topToolbar)
        bottomToolbar = findViewById(R.id.bottomToolbar)
        geckoView = findViewById(R.id.geckoView)
        progressBar = findViewById(R.id.pageProgressBar)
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

    private fun applyLanguageLayout() {
        val dir = if (isAr) View.LAYOUT_DIRECTION_RTL else View.LAYOUT_DIRECTION_LTR
        rootContainer.layoutDirection = dir
        topToolbar.layoutDirection = dir
        bottomToolbar.layoutDirection = dir

        urlBar.hint = tr("Search or enter address", "ابحث أو اكتب رابطاً")
        videoSnifferFab.text = tr("Play / Download Video", "تشغيل / تحميل الفيديو")

        btnShield.contentDescription = tr("Privacy Shield", "درع الخصوصية")
        btnRefresh.contentDescription = tr("Reload", "تحديث")
        btnBack.contentDescription = tr("Back", "للخلف")
        btnForward.contentDescription = tr("Forward", "للأمام")
        btnHome.contentDescription = tr("Home", "الرئيسية")
        btnDownloads.contentDescription = tr("Downloads", "التنزيلات")
        btnTabs.contentDescription = tr("Tabs", "التبويبات")
        btnMenu.contentDescription = tr("Menu", "القائمة")

        btnBack.setImageResource(if (isAr) R.drawable.ic_forward else R.drawable.ic_back)
        btnForward.setImageResource(if (isAr) R.drawable.ic_back else R.drawable.ic_forward)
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
                            if (tabs.isNotEmpty() && tab == currentTab()) {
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
            if (hasFocus) {
                if (isHomeUrl(urlBar.text.toString())) {
                    urlBar.setText("")
                } else {
                    urlBar.selectAll()
                }
            }
        }

        btnShield.setOnClickListener { showPrivacyDialog() }
        btnBack.setOnClickListener { if (currentTab().canGoBack) currentTab().session.goBack() }
        btnForward.setOnClickListener { if (currentTab().canGoForward) currentTab().session.goForward() }
        btnRefresh.setOnClickListener {
            if (isHomeUrl(currentTab().url)) {
                loadStartPage(currentTab())
            } else {
                currentTab().session.reload()
            }
        }
        btnHome.setOnClickListener { loadStartPage(currentTab()) }
        btnDownloads.setOnClickListener {
            startActivity(Intent(this, DownloadsActivity::class.java))
        }
        btnTabs.setOnClickListener { showTabsDialog() }
        btnMenu.setOnClickListener { showBrowserMenu() }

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

    private fun createTab(
        url: String,
        isPrivate: Boolean,
        switchTo: Boolean,
        loadInitial: Boolean = true
    ): BrowserTab {
        val settings = GeckoSessionSettings.Builder()
            .usePrivateMode(isPrivate)
            .build()
        val session = GeckoSession(settings)
        val tab = BrowserTab(
            id = nextTabId++,
            session = session,
            isPrivate = isPrivate,
            url = url,
            title = if (isPrivate) tr("Private Tab", "تبويب خاص") else tr("Start Page", "الصفحة الرئيسية")
        )

        session.navigationDelegate = object : GeckoSession.NavigationDelegate {
            override fun onLoadRequest(
                session: GeckoSession,
                request: GeckoSession.NavigationDelegate.LoadRequest
            ): GeckoResult<AllowOrDeny> {
                val uri = request.uri
                val lower = uri.lowercase()
                return when {
                    lower.startsWith("http://") ||
                        lower.startsWith("https://") ||
                        lower.startsWith("about:") ||
                        lower.startsWith("data:") ||
                        lower.startsWith("blob:") ||
                        lower.startsWith("resource:") -> {
                        GeckoResult.fromValue(AllowOrDeny.ALLOW)
                    }
                    lower.startsWith("mailto:") ||
                        lower.startsWith("tel:") ||
                        lower.startsWith("sms:") ||
                        lower.startsWith("geo:") -> {
                        try {
                            startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(uri)))
                        } catch (_: Exception) {
                            Toast.makeText(
                                this@MainBrowserActivity,
                                tr("No app available to open this link", "لا يوجد تطبيق لفتح هذا الرابط"),
                                Toast.LENGTH_SHORT
                            ).show()
                        }
                        GeckoResult.fromValue(AllowOrDeny.DENY)
                    }
                    else -> GeckoResult.fromValue(AllowOrDeny.ALLOW)
                }
            }

            override fun onNewSession(
                session: GeckoSession,
                uri: String
            ): GeckoResult<GeckoSession> {
                val newTab = createTab(
                    url = uri,
                    isPrivate = tab.isPrivate,
                    switchTo = true,
                    loadInitial = false
                )
                return GeckoResult.fromValue(newTab.session)
            }

            override fun onLocationChange(
                session: GeckoSession,
                url: String?,
                perms: MutableList<GeckoSession.PermissionDelegate.ContentPermission>,
                hasUserGesture: Boolean
            ) {
                if (url == null) return
                val normalized = if (isHomeUrl(url)) HOME_URL else url
                tab.url = normalized
                tab.detectedVideoUrl = if (isDirectVideoUrl(normalized)) normalized else null
                if (!tab.isPrivate && !isHomeUrl(normalized) && !normalized.startsWith("about:")) {
                    store.addHistory(tab.title, normalized)
                }
                if (tabs.isNotEmpty() && tab == currentTab()) {
                    runOnUiThread { syncToolbarUi() }
                }
            }

            override fun onCanGoBack(session: GeckoSession, canGoBack: Boolean) {
                tab.canGoBack = canGoBack
                if (tabs.isNotEmpty() && tab == currentTab()) runOnUiThread { syncToolbarUi() }
            }

            override fun onCanGoForward(session: GeckoSession, canGoForward: Boolean) {
                tab.canGoForward = canGoForward
                if (tabs.isNotEmpty() && tab == currentTab()) runOnUiThread { syncToolbarUi() }
            }
        }

        session.progressDelegate = object : GeckoSession.ProgressDelegate {
            override fun onPageStart(session: GeckoSession, url: String) {
                if (tabs.isNotEmpty() && tab == currentTab()) {
                    runOnUiThread {
                        progressBar.visibility = View.VISIBLE
                        progressBar.progress = 10
                    }
                }
            }

            override fun onProgressChange(session: GeckoSession, progress: Int) {
                if (tabs.isNotEmpty() && tab == currentTab()) {
                    runOnUiThread {
                        progressBar.visibility = if (progress in 1..99) View.VISIBLE else View.GONE
                        progressBar.progress = progress
                    }
                }
            }

            override fun onPageStop(session: GeckoSession, success: Boolean) {
                if (tabs.isNotEmpty() && tab == currentTab()) {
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

            override fun onContextMenu(
                session: GeckoSession,
                screenX: Int,
                screenY: Int,
                element: GeckoSession.ContentDelegate.ContextElement
            ) {
                runOnUiThread {
                    showContextMenuSheet(element)
                }
            }

            override fun onExternalResponse(session: GeckoSession, response: WebResponse) {
                val downloadUrl = response.uri
                val contentType = response.headers["Content-Type"]
                    ?: response.headers["content-type"]
                    ?: ""
                val isXpi = downloadUrl.substringBefore('?').lowercase().endsWith(".xpi") ||
                    contentType.contains("xpinstall", ignoreCase = true)

                runOnUiThread {
                    if (isXpi) {
                        promptInstallExtension(downloadUrl)
                    } else if (isDirectVideoUrl(downloadUrl)) {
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

        if (loadInitial) {
            if (isHomeUrl(url)) {
                loadStartPage(tab)
            } else {
                loadUrlInTab(tab, url)
            }
        }
        return tab
    }

    private fun switchToTab(index: Int) {
        if (index !in tabs.indices) return
        activeTabIndex = index
        val activeSession = currentTab().session
        geckoView.setSession(activeSession)
        activeSession.setActive(true)
        syncToolbarUi()
    }

    private fun closeTab(index: Int) {
        if (tabs.size <= 1) {
            loadStartPage(tabs[0])
            return
        }
        val removed = tabs.removeAt(index)
        removed.session.close()
        activeTabIndex = activeTabIndex.coerceAtMost(tabs.lastIndex)
        switchToTab(activeTabIndex)
    }

    private fun navigate(rawInput: String) {
        val trimmed = rawInput.trim()
        if (trimmed.isEmpty()) return
        val target = when {
            trimmed.startsWith("http://") || trimmed.startsWith("https://") || trimmed.startsWith("about:") -> trimmed
            trimmed.contains(".") && !trimmed.contains(" ") -> "https://$trimmed"
            else -> store.getSearchUrl(URLEncoder.encode(trimmed, "UTF-8"))
        }
        loadUrlInTab(currentTab(), target)
    }

    private fun loadUrlInTab(tab: BrowserTab, url: String) {
        if (isHomeUrl(url)) {
            loadStartPage(tab)
            return
        }
        tab.url = url
        tab.detectedVideoUrl = if (isDirectVideoUrl(url)) url else null
        tab.session.loadUri(url)
        if (tabs.isNotEmpty() && tab == currentTab()) syncToolbarUi()
    }

    private fun loadStartPage(tab: BrowserTab) {
        tab.url = HOME_URL
        tab.title = tr("Start Page", "الصفحة الرئيسية")
        tab.detectedVideoUrl = null
        val html = buildStartPageHtml()
        tab.session.load(GeckoSession.Loader().data(html.toByteArray(Charsets.UTF_8), "text/html"))
        if (tabs.isNotEmpty() && tab == currentTab()) syncToolbarUi()
    }

    private fun buildStartPageHtml(): String {
        val dir = if (isAr) "rtl" else "ltr"
        val lang = if (isAr) "ar" else "en"
        val heading = tr("FoxStream Browser", "FoxStream Browser")
        val sub = tr(
            "Firefox privacy, extensions, video player & fast downloads",
            "خصوصية فايرفوكس مع الإضافات ومشغل الفيديو والتحميل السريع"
        )
        val placeholder = tr("Search the web...", "ابحث في الإنترنت...")
        val btnText = tr("Search", "بحث")
        val note = tr(
            "Use the top address bar to browse, or tap the bottom menu for Extensions, Speed Dial, Settings, and About.",
            "استخدم شريط العناوين بالأعلى للتصفح، أو افتح القائمة بالأسفل للإضافات وصفحة البداية والإعدادات وحول المتصفح."
        )
        val searchBase = store.getSearchBaseUrl()
        val tilesHtml = store.getSpeedDial().joinToString("\n") { item ->
            val safeTitle = TextUtils.htmlEncode(item.title)
            val safeUrl = TextUtils.htmlEncode(item.url)
            val badge = TextUtils.htmlEncode(item.title.trim().take(2).uppercase().ifBlank { "★" })
            """<a class="tile" href="$safeUrl"><div class="badge">$badge</div><span>$safeTitle</span></a>"""
        }

        return """
            <!DOCTYPE html>
            <html lang="$lang" dir="$dir">
            <head>
              <meta charset="UTF-8" />
              <meta name="viewport" content="width=device-width, initial-scale=1.0" />
              <title>$heading</title>
              <style>
                * { box-sizing: border-box; font-family: system-ui, -apple-system, sans-serif; }
                body { margin: 0; padding: 28px 18px; background: #f8f9fb; color: #0f172a; }
                .hero { text-align: center; margin-bottom: 22px; }
                .logo { width: 54px; height: 54px; border-radius: 16px; background: #e8590c; color: #fff; font-size: 24px; font-weight: 800; display: inline-flex; align-items: center; justify-content: center; margin-bottom: 10px; }
                h1 { font-size: 21px; margin: 0 0 6px; }
                p { font-size: 13px; color: #64748b; margin: 0; line-height: 1.5; }
                .search { display: flex; gap: 8px; margin: 20px auto 26px; max-width: 480px; }
                .search input { flex: 1; height: 46px; border-radius: 24px; border: 1px solid #cbd5e1; padding: 0 18px; font-size: 14px; background: #fff; outline: none; }
                .search button { height: 46px; padding: 0 18px; border-radius: 24px; border: none; background: #e8590c; color: #fff; font-size: 14px; font-weight: 700; }
                .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; max-width: 480px; margin: 0 auto; }
                .tile { background: #fff; border: 1px solid #e2e8f0; border-radius: 14px; padding: 14px 8px; text-align: center; text-decoration: none; color: #0f172a; font-size: 12px; font-weight: 600; display: block; overflow: hidden; }
                .tile span { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
                .badge { width: 38px; height: 38px; border-radius: 10px; background: #fff4ed; color: #e8590c; font-weight: 800; font-size: 14px; display: flex; align-items: center; justify-content: center; margin: 0 auto 8px; }
                .note { text-align: center; margin-top: 26px; font-size: 12px; color: #64748b; line-height: 1.6; max-width: 460px; margin-inline: auto; }
              </style>
            </head>
            <body>
              <div class="hero">
                <div class="logo">F</div>
                <h1>$heading</h1>
                <p>$sub</p>
              </div>
              <form class="search" onsubmit="var q=document.getElementById('q').value.trim(); if(q) location.href='$searchBase'+encodeURIComponent(q); return false;">
                <input id="q" type="search" placeholder="$placeholder" />
                <button type="submit">$btnText</button>
              </form>
              <div class="grid">
                $tilesHtml
              </div>
              <p class="note">$note</p>
            </body>
            </html>
        """.trimIndent()
    }

    private fun syncToolbarUi() {
        val tab = currentTab()
        val displayUrl = if (isHomeUrl(tab.url)) "" else tab.url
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
            val privateBg = ContextCompat.getColor(this, R.color.surface_private)
            topToolbar.setBackgroundColor(privateBg)
            bottomToolbar.setBackgroundColor(privateBg)
            urlBar.backgroundTintList = ColorStateList.valueOf(ContextCompat.getColor(this, R.color.surface_private_bar))
            urlBar.setTextColor(Color.WHITE)
            urlBar.setHintTextColor(ContextCompat.getColor(this, R.color.private_violet))
            tabsCountText.setTextColor(Color.WHITE)
            (tabsCountText.background.mutate() as? GradientDrawable)
                ?.setStroke((2 * resources.displayMetrics.density).toInt(), Color.WHITE)
            ImageViewCompat.setImageTintList(btnShield, ColorStateList.valueOf(ContextCompat.getColor(this, R.color.private_violet)))
            listOf(btnBack, btnForward, btnRefresh, btnHome, btnDownloads, btnMenu).forEach {
                ImageViewCompat.setImageTintList(it, whiteTint)
            }
        } else {
            val primaryColor = ContextCompat.getColor(this, R.color.text_primary)
            val primaryTint = ColorStateList.valueOf(primaryColor)
            val toolbarBg = ContextCompat.getColor(this, R.color.surface_toolbar)
            topToolbar.setBackgroundColor(toolbarBg)
            bottomToolbar.setBackgroundColor(toolbarBg)
            urlBar.backgroundTintList = ColorStateList.valueOf(ContextCompat.getColor(this, R.color.surface_url_bar))
            urlBar.setTextColor(primaryColor)
            urlBar.setHintTextColor(ContextCompat.getColor(this, R.color.text_secondary))
            tabsCountText.setTextColor(primaryColor)
            (tabsCountText.background.mutate() as? GradientDrawable)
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

    private fun showBrowserMenu() {
        val dialog = BottomSheetDialog(this, R.style.Theme_FoxStream_BottomSheet)
        val view = layoutInflater.inflate(R.layout.sheet_browser_menu, null)
        val root = view.findViewById<LinearLayout>(R.id.menuSheetRoot)
        root.layoutDirection = if (isAr) View.LAYOUT_DIRECTION_RTL else View.LAYOUT_DIRECTION_LTR
        val tab = currentTab()

        // Localize texts
        view.findViewById<TextView>(R.id.sheetSubtitle).text = tr(
            "GeckoView Engine · Private & Fast",
            "محرك GeckoView · سريع وآمن"
        )
        view.findViewById<TextView>(R.id.toggleShieldLabel).text = tr("Ad Shield", "درع الحماية")
        view.findViewById<TextView>(R.id.toggleHttpsLabel).text = tr("HTTPS-Only", "HTTPS فقط")
        view.findViewById<TextView>(R.id.toggleDesktopLabel).text = tr("Desktop", "سطح المكتب")
        view.findViewById<TextView>(R.id.togglePrivateLabel).text = tr("Private", "تبويب خاص")
        view.findViewById<TextView>(R.id.togglePrivateState).text = tr("New", "جديد")

        view.findViewById<TextView>(R.id.menuExtensionsTitle).text = tr("Extensions", "الإضافات")
        view.findViewById<TextView>(R.id.menuExtensionsSub).text = tr(
            "Install & manage Firefox add-ons",
            "تثبيت وإدارة إضافات فايرفوكس"
        )
        view.findViewById<ImageView>(R.id.menuExtensionsArrow).setImageResource(
            if (isAr) R.drawable.ic_back else R.drawable.ic_forward
        )

        view.findViewById<TextView>(R.id.menuBookmarksLabel).text = tr("Bookmarks", "المفضلة")
        view.findViewById<TextView>(R.id.menuDownloadsLabel).text = tr("Downloads", "التنزيلات")
        view.findViewById<TextView>(R.id.menuHistoryLabel).text = tr("History", "السجل")
        view.findViewById<TextView>(R.id.menuSpeedDialLabel).text = tr("Speed Dial", "صفحة البداية")

        view.findViewById<TextView>(R.id.menuAddSpeedDialLabel).text = tr(
            "Add to Speed Dial (Start Page)",
            "إضافة إلى صفحة البداية"
        )
        view.findViewById<TextView>(R.id.menuAddBookmarkLabel).text = tr(
            "Add to Bookmarks",
            "إضافة إلى المفضلة"
        )
        view.findViewById<TextView>(R.id.menuAmoStoreLabel).text = tr(
            "Firefox Add-ons Store",
            "متجر إضافات فايرفوكس"
        )
        view.findViewById<TextView>(R.id.menuVideoPlayerLabel).text = tr("Video Player", "مشغل الفيديو")
        view.findViewById<TextView>(R.id.menuFindLabel).text = tr("Find in page", "بحث داخل الصفحة")
        view.findViewById<TextView>(R.id.menuShareLabel).text = tr("Share", "مشاركة")
        view.findViewById<TextView>(R.id.menuCopyLabel).text = tr("Copy link", "نسخ الرابط")
        view.findViewById<TextView>(R.id.menuNewTabLabel).text = tr("New tab", "تبويب جديد")
        view.findViewById<TextView>(R.id.menuReloadLabel).text = tr("Reload", "تحديث")
        view.findViewById<TextView>(R.id.menuSettingsLabel).text = tr("Settings", "الإعدادات")
        view.findViewById<TextView>(R.id.menuAboutLabel).text = tr(
            "About FoxStream Browser",
            "حول FoxStream Browser"
        )
        view.findViewById<TextView>(R.id.menuExitLabel).text = tr(
            "Exit FoxStream Browser",
            "خروج من المتصفح"
        )

        // Helper to update quick toggle visual state
        fun styleToggle(circle: FrameLayout, icon: ImageView, stateText: TextView, active: Boolean) {
            circle.setBackgroundResource(if (active) R.drawable.bg_quick_toggle_on else R.drawable.bg_quick_toggle_off)
            val tintColor = if (active) Color.WHITE else ContextCompat.getColor(this, R.color.text_primary)
            ImageViewCompat.setImageTintList(icon, ColorStateList.valueOf(tintColor))
            stateText.text = if (active) tr("On", "مفعّل") else tr("Off", "معطّل")
        }

        val shieldCircle = view.findViewById<FrameLayout>(R.id.toggleShieldCircle)
        val shieldIcon = view.findViewById<ImageView>(R.id.toggleShieldIcon)
        val shieldState = view.findViewById<TextView>(R.id.toggleShieldState)
        styleToggle(shieldCircle, shieldIcon, shieldState, store.strictProtection)

        val httpsCircle = view.findViewById<FrameLayout>(R.id.toggleHttpsCircle)
        val httpsIcon = view.findViewById<ImageView>(R.id.toggleHttpsIcon)
        val httpsState = view.findViewById<TextView>(R.id.toggleHttpsState)
        styleToggle(httpsCircle, httpsIcon, httpsState, store.httpsOnly)

        val desktopCircle = view.findViewById<FrameLayout>(R.id.toggleDesktopCircle)
        val desktopIcon = view.findViewById<ImageView>(R.id.toggleDesktopIcon)
        val desktopState = view.findViewById<TextView>(R.id.toggleDesktopState)
        styleToggle(desktopCircle, desktopIcon, desktopState, tab.desktopMode)

        // Wire toggle clicks
        view.findViewById<View>(R.id.toggleShieldCard).setOnClickListener {
            store.strictProtection = !store.strictProtection
            styleToggle(shieldCircle, shieldIcon, shieldState, store.strictProtection)
            Toast.makeText(this, tr("Applies on next restart", "سيُطبق عند إعادة فتح التطبيق"), Toast.LENGTH_SHORT).show()
        }
        view.findViewById<View>(R.id.toggleHttpsCard).setOnClickListener {
            store.httpsOnly = !store.httpsOnly
            styleToggle(httpsCircle, httpsIcon, httpsState, store.httpsOnly)
            Toast.makeText(this, tr("Applies on next restart", "سيُطبق عند إعادة فتح التطبيق"), Toast.LENGTH_SHORT).show()
        }
        view.findViewById<View>(R.id.toggleDesktopCard).setOnClickListener {
            tab.desktopMode = !tab.desktopMode
            tab.session.settings.userAgentMode =
                if (tab.desktopMode) GeckoSessionSettings.USER_AGENT_MODE_DESKTOP
                else GeckoSessionSettings.USER_AGENT_MODE_MOBILE
            tab.session.reload()
            dialog.dismiss()
        }
        view.findViewById<View>(R.id.togglePrivateCard).setOnClickListener {
            dialog.dismiss()
            createTab(HOME_URL, isPrivate = true, switchTo = true)
        }

        // Header actions
        view.findViewById<View>(R.id.sheetHeaderPower).setOnClickListener {
            dialog.dismiss()
            exitBrowser()
        }
        view.findViewById<View>(R.id.sheetHeaderSettings).setOnClickListener {
            dialog.dismiss()
            showSettingsDialog()
        }

        // Menu actions
        view.findViewById<View>(R.id.menuItemExtensions).setOnClickListener {
            dialog.dismiss()
            startActivity(Intent(this, ExtensionsActivity::class.java))
        }
        view.findViewById<View>(R.id.menuItemBookmarks).setOnClickListener {
            dialog.dismiss()
            showBookmarksDialog()
        }
        view.findViewById<View>(R.id.menuItemDownloads).setOnClickListener {
            dialog.dismiss()
            startActivity(Intent(this, DownloadsActivity::class.java))
        }
        view.findViewById<View>(R.id.menuItemHistory).setOnClickListener {
            dialog.dismiss()
            showHistoryDialog()
        }
        view.findViewById<View>(R.id.menuItemSpeedDial).setOnClickListener {
            dialog.dismiss()
            showSpeedDialDialog()
        }
        view.findViewById<View>(R.id.menuItemAddSpeedDial).setOnClickListener {
            dialog.dismiss()
            if (isHomeUrl(tab.url)) {
                Toast.makeText(this, tr("Open a website first", "افتح موقعاً أولاً"), Toast.LENGTH_SHORT).show()
            } else {
                store.addSpeedDial(tab.title, tab.url)
                Toast.makeText(this, tr("Added to Speed Dial", "تمت الإضافة لصفحة البداية"), Toast.LENGTH_SHORT).show()
            }
        }
        view.findViewById<View>(R.id.menuItemAddBookmark).setOnClickListener {
            dialog.dismiss()
            if (isHomeUrl(tab.url)) {
                Toast.makeText(this, tr("Open a website first", "افتح موقعاً أولاً"), Toast.LENGTH_SHORT).show()
            } else {
                store.addBookmark(tab.title, tab.url)
                Toast.makeText(this, tr("Added to Bookmarks", "تم الحفظ في المفضلة"), Toast.LENGTH_SHORT).show()
            }
        }
        view.findViewById<View>(R.id.menuItemAmoStore).setOnClickListener {
            dialog.dismiss()
            loadUrlInTab(tab, addonsStoreUrl())
        }
        view.findViewById<View>(R.id.menuItemVideoPlayer).setOnClickListener {
            dialog.dismiss()
            openVideoPlayer(tab.detectedVideoUrl ?: "", tab.title)
        }
        view.findViewById<View>(R.id.menuItemFind).setOnClickListener {
            dialog.dismiss()
            showFindInPageDialog()
        }
        view.findViewById<View>(R.id.menuItemShare).setOnClickListener {
            dialog.dismiss()
            shareUrl(tab.title, tab.url)
        }
        view.findViewById<View>(R.id.menuItemCopy).setOnClickListener {
            dialog.dismiss()
            copyUrl(tab.url)
        }
        view.findViewById<View>(R.id.menuItemNewTab).setOnClickListener {
            dialog.dismiss()
            createTab(HOME_URL, isPrivate = false, switchTo = true)
        }
        view.findViewById<View>(R.id.menuItemReload).setOnClickListener {
            dialog.dismiss()
            if (isHomeUrl(tab.url)) loadStartPage(tab) else tab.session.reload()
        }
        view.findViewById<View>(R.id.menuItemSettings).setOnClickListener {
            dialog.dismiss()
            showSettingsDialog()
        }
        view.findViewById<View>(R.id.menuItemAbout).setOnClickListener {
            dialog.dismiss()
            showAboutDialog()
        }
        view.findViewById<View>(R.id.menuItemExit).setOnClickListener {
            dialog.dismiss()
            exitBrowser()
        }

        dialog.setContentView(view)
        dialog.behavior.state = BottomSheetBehavior.STATE_EXPANDED
        dialog.behavior.skipCollapsed = true
        dialog.show()
    }

    private fun showContextMenuSheet(element: GeckoSession.ContentDelegate.ContextElement) {
        val linkUrl = element.linkUri?.takeIf { it.isNotBlank() }
        val srcUrl = element.srcUri?.takeIf { it.isNotBlank() }
        val primaryUrl = linkUrl ?: srcUrl ?: return

        val isVideo = element.type == GeckoSession.ContentDelegate.ContextElement.TYPE_VIDEO ||
            (srcUrl != null && isDirectVideoUrl(srcUrl)) ||
            (linkUrl != null && isDirectVideoUrl(linkUrl))
        val isImage = element.type == GeckoSession.ContentDelegate.ContextElement.TYPE_IMAGE

        val dialog = BottomSheetDialog(this, R.style.Theme_FoxStream_BottomSheet)
        val view = layoutInflater.inflate(R.layout.sheet_context_menu, null)
        val root = view.findViewById<LinearLayout>(R.id.contextSheetRoot)
        root.layoutDirection = if (isAr) View.LAYOUT_DIRECTION_RTL else View.LAYOUT_DIRECTION_LTR

        val heading = when {
            isVideo -> tr("Video Options", "خيارات الفيديو")
            isImage && linkUrl != null -> tr("Image & Link Options", "خيارات الصورة والرابط")
            isImage -> tr("Image Options", "خيارات الصورة")
            else -> element.title?.takeIf { it.isNotBlank() } ?: tr("Link Options", "خيارات الرابط")
        }
        view.findViewById<TextView>(R.id.contextTitle).text = heading
        view.findViewById<TextView>(R.id.contextUrl).text = primaryUrl

        val container = view.findViewById<LinearLayout>(R.id.contextActionsContainer)

        fun addRow(label: String, iconRes: Int, onClick: () -> Unit) {
            if (container.childCount > 0) {
                val divider = View(this).apply {
                    layoutParams = LinearLayout.LayoutParams(
                        LinearLayout.LayoutParams.MATCH_PARENT,
                        (1 * resources.displayMetrics.density).toInt()
                    ).apply {
                        val h = (14 * resources.displayMetrics.density).toInt()
                        marginStart = h
                        marginEnd = h
                    }
                    setBackgroundColor(Color.parseColor("#E2E8F0"))
                }
                container.addView(divider)
            }
            val row = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                val ph = (14 * resources.displayMetrics.density).toInt()
                setPadding(ph, 0, ph, 0)
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    (50 * resources.displayMetrics.density).toInt()
                )
                isClickable = true
                isFocusable = true
                setOnClickListener {
                    dialog.dismiss()
                    onClick()
                }
            }
            val icon = ImageView(this).apply {
                val sz = (22 * resources.displayMetrics.density).toInt()
                layoutParams = LinearLayout.LayoutParams(sz, sz)
                setImageResource(iconRes)
                ImageViewCompat.setImageTintList(
                    this,
                    ColorStateList.valueOf(ContextCompat.getColor(this@MainBrowserActivity, R.color.text_primary))
                )
            }
            val text = TextView(this).apply {
                text = label
                textSize = 14f
                setTextColor(ContextCompat.getColor(this@MainBrowserActivity, R.color.text_primary))
                val ms = (14 * resources.displayMetrics.density).toInt()
                layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply {
                    marginStart = ms
                }
            }
            row.addView(icon)
            row.addView(text)
            container.addView(row)
        }

        if (isVideo) {
            val mediaUrl = srcUrl ?: linkUrl ?: primaryUrl
            addRow(tr("Play in Video Player", "تشغيل في مشغل الفيديو"), R.drawable.ic_play) {
                openVideoPlayer(mediaUrl, element.title ?: currentTab().title)
            }
            addRow(tr("Fast Download Video", "تحميل الفيديو بسرعة عالية"), R.drawable.ic_download) {
                openDownloader(mediaUrl)
            }
            addRow(tr("Copy video link", "نسخ رابط الفيديو"), R.drawable.ic_copy) {
                copyUrl(mediaUrl)
            }
        }

        if (linkUrl != null) {
            addRow(tr("Open link in new tab", "فتح الرابط في تبويب جديد"), R.drawable.ic_add) {
                createTab(linkUrl, isPrivate = false, switchTo = true)
            }
            addRow(tr("Open link in private tab", "فتح الرابط في تبويب خاص"), R.drawable.ic_private) {
                createTab(linkUrl, isPrivate = true, switchTo = true)
            }
            addRow(tr("Copy link address", "نسخ عنوان الرابط"), R.drawable.ic_copy) {
                copyUrl(linkUrl)
            }
            addRow(tr("Share link", "مشاركة الرابط"), R.drawable.ic_share) {
                shareUrl(element.title ?: linkUrl, linkUrl)
            }
            addRow(tr("Download link", "تنزيل الرابط"), R.drawable.ic_download) {
                openDownloader(linkUrl)
            }
            addRow(tr("Add link to Bookmarks", "إضافة الرابط للمفضلة"), R.drawable.ic_bookmark) {
                store.addBookmark(element.title ?: linkUrl, linkUrl)
                Toast.makeText(this, tr("Added to Bookmarks", "تم الحفظ في المفضلة"), Toast.LENGTH_SHORT).show()
            }
            addRow(tr("Add link to Speed Dial", "إضافة الرابط لصفحة البداية"), R.drawable.ic_speed_dial) {
                store.addSpeedDial(element.title ?: linkUrl, linkUrl)
                Toast.makeText(this, tr("Added to Speed Dial", "تمت الإضافة لصفحة البداية"), Toast.LENGTH_SHORT).show()
            }
        }

        if (isImage && srcUrl != null) {
            addRow(tr("Open image in new tab", "فتح الصورة في تبويب جديد"), R.drawable.ic_add) {
                createTab(srcUrl, isPrivate = currentTab().isPrivate, switchTo = true)
            }
            addRow(tr("Download image", "تنزيل الصورة"), R.drawable.ic_download) {
                openDownloader(srcUrl)
            }
            addRow(tr("Copy image link", "نسخ رابط الصورة"), R.drawable.ic_copy) {
                copyUrl(srcUrl)
            }
        }

        dialog.setContentView(view)
        dialog.behavior.state = BottomSheetBehavior.STATE_EXPANDED
        dialog.behavior.skipCollapsed = true
        dialog.show()
    }

    private fun showPrivacyDialog() {
        val strictLabel = tr(
            "Strict Tracking Protection: ${if (store.strictProtection) "ON" else "OFF"}",
            "حماية صارمة من التتبع: ${if (store.strictProtection) "مفعّلة" else "معطّلة"}"
        )
        val httpsLabel = tr(
            "HTTPS-Only Mode: ${if (store.httpsOnly) "ON" else "OFF"}",
            "وضع HTTPS فقط: ${if (store.httpsOnly) "مفعّل" else "معطّل"}"
        )
        val countLabel = tr(
            "Trackers blocked: ${store.trackersBlockedTotal}",
            "المتتبعات المحجوبة: ${store.trackersBlockedTotal}"
        )
        val privateLabel = tr("New private tab", "تبويب خاص جديد")

        AlertDialog.Builder(this)
            .setTitle(tr("Privacy Shield", "درع الخصوصية"))
            .setItems(arrayOf(strictLabel, httpsLabel, countLabel, privateLabel)) { _, which ->
                when (which) {
                    0 -> {
                        store.strictProtection = !store.strictProtection
                        Toast.makeText(this, tr("Applies on next restart", "سيُطبق التغيير عند إعادة فتح التطبيق"), Toast.LENGTH_SHORT).show()
                    }
                    1 -> {
                        store.httpsOnly = !store.httpsOnly
                        Toast.makeText(this, tr("Applies on next restart", "سيُطبق التغيير عند إعادة فتح التطبيق"), Toast.LENGTH_SHORT).show()
                    }
                    3 -> createTab(HOME_URL, isPrivate = true, switchTo = true)
                }
            }
            .setPositiveButton(tr("Close", "إغلاق"), null)
            .show()
    }

    private fun showTabsDialog() {
        val items = tabs.mapIndexed { idx, tab ->
            val mark = if (idx == activeTabIndex) "● " else ""
            val priv = if (tab.isPrivate) tr(" [Private]", " [خاص]") else ""
            "$mark${tab.title}$priv"
        }.toTypedArray()

        AlertDialog.Builder(this)
            .setTitle(tr("Open Tabs (${tabs.size})", "التبويبات المفتوحة (${tabs.size})"))
            .setItems(items) { _, which -> switchToTab(which) }
            .setPositiveButton(tr("New tab", "تبويب جديد")) { _, _ ->
                createTab(HOME_URL, isPrivate = false, switchTo = true)
            }
            .setNeutralButton(tr("Private tab", "تبويب خاص")) { _, _ ->
                createTab(HOME_URL, isPrivate = true, switchTo = true)
            }
            .setNegativeButton(tr("Close tab", "إغلاق الحالي")) { _, _ -> closeTab(activeTabIndex) }
            .show()
    }

    private fun showBookmarksDialog() {
        val list = store.getBookmarks()
        if (list.isEmpty()) {
            AlertDialog.Builder(this)
                .setTitle(tr("Bookmarks", "المفضلة"))
                .setMessage(tr("No bookmarks saved yet.", "لا توجد مواقع محفوظة في المفضلة."))
                .setPositiveButton(tr("OK", "موافق"), null)
                .show()
            return
        }
        showLinkDialog(
            title = tr("Bookmarks", "المفضلة"),
            items = list,
            onRemove = { link ->
                store.removeBookmark(link.url)
                Toast.makeText(this, tr("Bookmark removed", "تم الحذف من المفضلة"), Toast.LENGTH_SHORT).show()
            }
        )
    }

    private fun showSpeedDialDialog() {
        val list = store.getSpeedDial()
        showLinkDialog(
            title = tr("Speed Dial (Start Page)", "مواقع صفحة البداية"),
            items = list,
            onRemove = { link ->
                store.removeSpeedDial(link.url)
                if (isHomeUrl(currentTab().url)) loadStartPage(currentTab())
                Toast.makeText(this, tr("Shortcut removed", "تم حذف الاختصار"), Toast.LENGTH_SHORT).show()
            },
            neutralLabel = tr("Reset defaults", "استعادة الافتراضي"),
            onNeutral = {
                store.resetSpeedDial()
                if (isHomeUrl(currentTab().url)) loadStartPage(currentTab())
            }
        )
    }

    private fun showHistoryDialog() {
        val list = store.getHistory()
        if (list.isEmpty()) {
            AlertDialog.Builder(this)
                .setTitle(tr("History", "سجل التصفح"))
                .setMessage(tr("Browsing history is empty.", "سجل التصفح فارغ."))
                .setPositiveButton(tr("OK", "موافق"), null)
                .show()
            return
        }
        val names = list.map { it.title }.toTypedArray()
        AlertDialog.Builder(this)
            .setTitle(tr("History", "سجل التصفح"))
            .setItems(names) { _, which -> loadUrlInTab(currentTab(), list[which].url) }
            .setNegativeButton(tr("Clear history", "مسح السجل")) { _, _ ->
                store.clearHistory()
                Toast.makeText(this, tr("History cleared", "تم مسح السجل"), Toast.LENGTH_SHORT).show()
            }
            .setPositiveButton(tr("Close", "إغلاق"), null)
            .show()
    }

    private fun showLinkDialog(
        title: String,
        items: List<SavedLink>,
        onRemove: (SavedLink) -> Unit,
        neutralLabel: String? = null,
        onNeutral: (() -> Unit)? = null
    ) {
        val names = items.map { it.title }.toTypedArray()
        val builder = AlertDialog.Builder(this)
            .setTitle(title)
            .setItems(names) { _, which ->
                val chosen = items[which]
                AlertDialog.Builder(this)
                    .setTitle(chosen.title)
                    .setMessage(chosen.url)
                    .setPositiveButton(tr("Open", "فتح")) { _, _ -> loadUrlInTab(currentTab(), chosen.url) }
                    .setNegativeButton(tr("Remove", "حذف")) { _, _ -> onRemove(chosen) }
                    .setNeutralButton(tr("Cancel", "إلغاء"), null)
                    .show()
            }
            .setPositiveButton(tr("Close", "إغلاق"), null)
        if (neutralLabel != null && onNeutral != null) {
            builder.setNeutralButton(neutralLabel) { _, _ -> onNeutral() }
        }
        builder.show()
    }

    private fun showFindInPageDialog() {
        val input = EditText(this).apply {
            hint = tr("Search text on this page...", "ابحث عن نص داخل الصفحة...")
            setSingleLine(true)
        }
        val session = currentTab().session
        session.finder.displayFlags = GeckoSession.FINDER_DISPLAY_HIGHLIGHT_ALL

        AlertDialog.Builder(this)
            .setTitle(tr("Find in page", "بحث داخل الصفحة"))
            .setView(input)
            .setPositiveButton(tr("Next", "التالي")) { _, _ ->
                val q = input.text.toString()
                if (q.isNotBlank()) {
                    session.finder.find(q, GeckoSession.FINDER_FIND_FORWARD)
                }
            }
            .setNeutralButton(tr("Previous", "السابق")) { _, _ ->
                val q = input.text.toString()
                if (q.isNotBlank()) {
                    session.finder.find(q, GeckoSession.FINDER_FIND_BACKWARDS)
                }
            }
            .setNegativeButton(tr("Clear", "مسح")) { _, _ ->
                session.finder.clear()
            }
            .show()
    }

    private fun shareUrl(title: String, url: String) {
        if (isHomeUrl(url)) {
            Toast.makeText(this, tr("Nothing to share on Start Page", "لا يوجد رابط للمشاركة"), Toast.LENGTH_SHORT).show()
            return
        }
        val shareIntent = Intent(Intent.ACTION_SEND).apply {
            type = "text/plain"
            putExtra(Intent.EXTRA_SUBJECT, title)
            putExtra(Intent.EXTRA_TEXT, url)
        }
        startActivity(Intent.createChooser(shareIntent, tr("Share link", "مشاركة الرابط")))
    }

    private fun copyUrl(url: String) {
        if (isHomeUrl(url)) {
            Toast.makeText(this, tr("Open a website first", "افتح موقعاً أولاً"), Toast.LENGTH_SHORT).show()
            return
        }
        val cb = getSystemService(CLIPBOARD_SERVICE) as ClipboardManager
        cb.setPrimaryClip(ClipData.newPlainText("url", url))
        Toast.makeText(this, tr("Link copied", "تم نسخ الرابط"), Toast.LENGTH_SHORT).show()
    }

    private fun showSettingsDialog() {
        val options = arrayOf(
            tr(
                "Language: ${if (isAr) "Arabic (العربية)" else "English"}",
                "اللغة: ${if (isAr) "العربية" else "English"}"
            ),
            tr(
                "Search engine: ${store.getSearchEngineLabel()}",
                "محرك البحث: ${store.getSearchEngineLabel()}"
            ),
            tr(
                "Strict tracking protection: ${if (store.strictProtection) "ON" else "OFF"}",
                "حماية صارمة من التتبع: ${if (store.strictProtection) "مفعّلة" else "معطّلة"}"
            ),
            tr(
                "HTTPS-Only mode: ${if (store.httpsOnly) "ON" else "OFF"}",
                "وضع HTTPS فقط: ${if (store.httpsOnly) "مفعّل" else "معطّل"}"
            ),
            tr(
                "Default download threads: ${store.defaultThreads}",
                "مسارات التحميل الافتراضية: ${store.defaultThreads}"
            ),
            tr("Manage Extensions", "إدارة الإضافات"),
            tr("Clear browsing history", "مسح سجل التصفح"),
            tr("Reset Speed Dial shortcuts", "استعادة اختصارات البداية")
        )

        AlertDialog.Builder(this)
            .setTitle(tr("Settings", "الإعدادات"))
            .setItems(options) { _, which ->
                when (which) {
                    0 -> showLanguagePicker()
                    1 -> showSearchEnginePicker()
                    2 -> {
                        store.strictProtection = !store.strictProtection
                        Toast.makeText(this, tr("Applies on next restart", "سيُطبق عند إعادة فتح التطبيق"), Toast.LENGTH_SHORT).show()
                    }
                    3 -> {
                        store.httpsOnly = !store.httpsOnly
                        Toast.makeText(this, tr("Applies on next restart", "سيُطبق عند إعادة فتح التطبيق"), Toast.LENGTH_SHORT).show()
                    }
                    4 -> {
                        val next = when (store.defaultThreads) {
                            4 -> 8
                            8 -> 16
                            else -> 4
                        }
                        store.defaultThreads = next
                        Toast.makeText(this, tr("Download threads set to $next", "تم ضبط المسارات على $next"), Toast.LENGTH_SHORT).show()
                    }
                    5 -> startActivity(Intent(this, ExtensionsActivity::class.java))
                    6 -> {
                        store.clearHistory()
                        Toast.makeText(this, tr("History cleared", "تم مسح السجل"), Toast.LENGTH_SHORT).show()
                    }
                    7 -> {
                        store.resetSpeedDial()
                        if (isHomeUrl(currentTab().url)) loadStartPage(currentTab())
                        Toast.makeText(this, tr("Speed Dial reset", "تمت استعادة صفحة البداية"), Toast.LENGTH_SHORT).show()
                    }
                }
            }
            .setPositiveButton(tr("Close", "إغلاق"), null)
            .show()
    }

    private fun showLanguagePicker() {
        val choices = arrayOf("English (Default)", "العربية (Arabic)")
        val checked = if (isAr) 1 else 0
        AlertDialog.Builder(this)
            .setTitle(tr("Choose Language", "اختر اللغة"))
            .setSingleChoiceItems(choices, checked) { dialog, which ->
                store.language = if (which == 1) "ar" else "en"
                applyLanguageLayout()
                syncToolbarUi()
                if (isHomeUrl(currentTab().url)) loadStartPage(currentTab())
                dialog.dismiss()
                Toast.makeText(this, tr("Language changed to English", "تم تغيير اللغة إلى العربية"), Toast.LENGTH_SHORT).show()
            }
            .setNegativeButton(tr("Cancel", "إلغاء"), null)
            .show()
    }

    private fun showSearchEnginePicker() {
        val engines = arrayOf("DuckDuckGo", "Google", "Bing")
        val keys = arrayOf("duckduckgo", "google", "bing")
        val checked = keys.indexOf(store.searchEngine).coerceAtLeast(0)
        AlertDialog.Builder(this)
            .setTitle(tr("Search Engine", "محرك البحث"))
            .setSingleChoiceItems(engines, checked) { dialog, which ->
                store.searchEngine = keys[which]
                if (isHomeUrl(currentTab().url)) loadStartPage(currentTab())
                dialog.dismiss()
            }
            .setNegativeButton(tr("Cancel", "إلغاء"), null)
            .show()
    }

    private fun showAboutDialog() {
        val info = if (isAr) {
            """
            الاسم: FoxStream Browser
            الإصدار: ${BuildConfig.VERSION_NAME} (بناء ${BuildConfig.VERSION_CODE})
            المعرّف: ${BuildConfig.APPLICATION_ID}

            النواة والمحرك: Mozilla GeckoView 134.0
            محرك العرض والسكربت: Gecko / SpiderMonkey
            مشغل الفيديو: AndroidX Media3 ExoPlayer 1.5.1
            مدير التنزيلات: OkHttp 4.12.0 (متعدد المسارات)
            الخصوصية: حماية متقدمة من التتبع وعزل الكوكيز
            دعم الإضافات: WebExtensions (.xpi)
            المنصة: Android API 24 - 35 (arm64-v8a)
            الترخيص: Apache 2.0 / MPL 2.0
            """.trimIndent()
        } else {
            """
            App: FoxStream Browser
            Version: ${BuildConfig.VERSION_NAME} (Build ${BuildConfig.VERSION_CODE})
            Package: ${BuildConfig.APPLICATION_ID}

            Core Engine: Mozilla GeckoView 134.0
            Web & JS Engine: Gecko / SpiderMonkey
            Video Player: AndroidX Media3 ExoPlayer 1.5.1
            Downloader: OkHttp 4.12.0 (Multi-Thread HTTP Range)
            Privacy: Enhanced Tracking Protection & Cookie Isolation
            Extensions: Firefox WebExtensions (.xpi)
            Platform: Android API 24 - 35 (arm64-v8a)
            License: Apache 2.0 / MPL 2.0
            """.trimIndent()
        }

        AlertDialog.Builder(this)
            .setIcon(R.mipmap.ic_launcher)
            .setTitle(tr("About FoxStream Browser", "حول FoxStream Browser"))
            .setMessage(info)
            .setPositiveButton(tr("OK", "موافق"), null)
            .show()
    }

    private fun promptInstallExtension(xpiUrl: String) {
        ExtensionPromptHelper.attach(this, runtime, isAr)
        Toast.makeText(this, tr("Downloading extension...", "جارٍ تحميل الإضافة..."), Toast.LENGTH_SHORT).show()
        runtime.webExtensionController.install(xpiUrl).accept(
            { ext ->
                runOnUiThread {
                    val name = ext?.metaData?.name ?: tr("Extension", "الإضافة")
                    Toast.makeText(
                        this,
                        tr("Installed $name", "تم تثبيت $name"),
                        Toast.LENGTH_SHORT
                    ).show()
                }
            },
            { err ->
                runOnUiThread {
                    if (!isFinishing && !isDestroyed) {
                        AlertDialog.Builder(this)
                            .setTitle(tr("Install Failed", "فشل تثبيت الإضافة"))
                            .setMessage(err?.message ?: tr("Unable to install extension.", "تعذر تثبيت الإضافة."))
                            .setPositiveButton(tr("OK", "موافق"), null)
                            .show()
                    }
                }
            }
        )
    }

    private fun showVideoActionDialog(videoUrl: String, title: String) {
        AlertDialog.Builder(this)
            .setTitle(tr("Video Detected", "تم اكتشاف فيديو"))
            .setMessage(videoUrl)
            .setPositiveButton(tr("Play in Video Player", "تشغيل في مشغل الفيديو")) { _, _ ->
                openVideoPlayer(videoUrl, title)
            }
            .setNeutralButton(tr("Fast Download", "تحميل سريع")) { _, _ ->
                openDownloader(videoUrl)
            }
            .setNegativeButton(tr("Cancel", "إلغاء"), null)
            .show()
    }

    private fun openVideoPlayer(videoUrl: String, title: String) {
        if (videoUrl.isBlank()) {
            Toast.makeText(
                this,
                tr("Open a page with a video first", "افتح صفحة تحتوي على فيديو أولاً"),
                Toast.LENGTH_LONG
            ).show()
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

    private fun exitBrowser() {
        tabs.forEach { it.session.close() }
        tabs.clear()
        finishAffinity()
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
        tabs.clear()
        super.onDestroy()
    }
}
