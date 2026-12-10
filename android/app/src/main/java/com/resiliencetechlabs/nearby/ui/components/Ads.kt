package com.resiliencetechlabs.nearby.ui.components

import android.app.Activity
import android.content.Context
import android.graphics.Color as AColor
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.util.TypedValue
import android.view.Gravity
import android.view.ViewGroup
import android.widget.Button
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import com.google.android.gms.ads.AdListener
import com.google.android.gms.ads.AdLoader
import com.google.android.gms.ads.AdRequest
import com.google.android.gms.ads.AdSize
import com.google.android.gms.ads.AdView
import com.google.android.gms.ads.FullScreenContentCallback
import com.google.android.gms.ads.LoadAdError
import com.google.android.gms.ads.MobileAds
import com.google.android.gms.ads.RequestConfiguration
import com.google.android.gms.ads.interstitial.InterstitialAd
import com.google.android.gms.ads.interstitial.InterstitialAdLoadCallback
import com.google.android.gms.ads.nativead.NativeAd
import com.google.android.gms.ads.nativead.NativeAdOptions
import com.google.android.gms.ads.nativead.NativeAdView
import com.google.android.ump.ConsentDebugSettings
import com.google.android.ump.ConsentInformation
import com.google.android.ump.ConsentRequestParameters
import com.google.android.ump.UserMessagingPlatform
import com.resiliencetechlabs.nearby.data.AppState
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.launch
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Google AdMob for the Android app. Everything is controlled live from Admin → App & branding → Ads:
 *  - a banner at the bottom of Explore,
 *  - native ads inside result lists (one after every N results), clearly marked "Ad",
 *  - one full-screen ad after publishing a listing or posting a job, at most every N minutes.
 * Never on sign-in, the listing form, place details, jobs, or account screens.
 * Google's consent form (UMP) runs first where the law requires it; no ad is requested before it allows.
 */
object Ads {
    // Google's public test units, used when the admin turns on test mode.
    private const val TEST_BANNER = "ca-app-pub-3940256099942544/9214589741"
    private const val TEST_NATIVE = "ca-app-pub-3940256099942544/2247696110"
    private const val TEST_INTERSTITIAL = "ca-app-pub-3940256099942544/1033173712"

    /** True once consent allows ads and the SDK has started. Screens recompose when it flips. */
    val ready = MutableStateFlow(false)
    val privacyOptionsRequired = MutableStateFlow(false)
    private val started = AtomicBoolean(false)
    private var consent: ConsentInformation? = null
    private var interstitial: InterstitialAd? = null
    private var loadingInterstitial = false
    private var lastShown = 0L

    private val cfg get() = AppState.config.value
    private fun enabled() = cfg.adsOn
    fun bannerUnit(): String? = if (!enabled()) null else if (cfg.adsTest) TEST_BANNER else cfg.adBanner.ifBlank { null }
    fun nativeUnit(): String? = if (!enabled() || cfg.adNativeEvery <= 0) null else if (cfg.adsTest) TEST_NATIVE else cfg.adNative.ifBlank { null }
    private fun interstitialUnit(): String? = if (!enabled() || cfg.adInterstitialMinutes <= 0) null else if (cfg.adsTest) TEST_INTERSTITIAL else cfg.adInterstitial.ifBlank { null }

    /** Call from the activity: asks for consent if needed, then starts the SDK. Safe to call again. */
    fun start(activity: Activity) {
        if (!enabled()) return
        val info = UserMessagingPlatform.getConsentInformation(activity).also { consent = it }
        val params = ConsentRequestParameters.Builder().apply {
            if (cfg.adsTest) setConsentDebugSettings(ConsentDebugSettings.Builder(activity).build())
        }.build()
        info.requestConsentInfoUpdate(activity, params, {
            UserMessagingPlatform.loadAndShowConsentFormIfRequired(activity) {
                privacyOptionsRequired.value = info.privacyOptionsRequirementStatus == ConsentInformation.PrivacyOptionsRequirementStatus.REQUIRED
                if (info.canRequestAds()) init(activity)
            }
        }, { if (info.canRequestAds()) init(activity) })
        // A user who consented before can see ads right away while the update runs.
        if (info.canRequestAds()) init(activity)
    }

    private fun init(ctx: Context) {
        if (!started.compareAndSet(false, true)) return
        MobileAds.setRequestConfiguration(
            RequestConfiguration.Builder().setMaxAdContentRating(RequestConfiguration.MAX_AD_CONTENT_RATING_T)
                .setTagForChildDirectedTreatment(RequestConfiguration.TAG_FOR_CHILD_DIRECTED_TREATMENT_FALSE).build(),
        )
        Thread {
            MobileAds.initialize(ctx.applicationContext) {
                AppState.scope.launch { ready.value = true; preloadInterstitial(ctx.applicationContext) }
            }
        }.start()
    }

    fun request(): AdRequest = AdRequest.Builder().build()

    private fun preloadInterstitial(ctx: Context) {
        val unit = interstitialUnit() ?: return
        if (!ready.value || interstitial != null || loadingInterstitial) return
        loadingInterstitial = true
        InterstitialAd.load(ctx, unit, request(), object : InterstitialAdLoadCallback() {
            override fun onAdLoaded(ad: InterstitialAd) { interstitial = ad; loadingInterstitial = false }
            override fun onAdFailedToLoad(e: LoadAdError) { interstitial = null; loadingInterstitial = false }
        })
    }

    /** After the user finishes something (published a listing, posted a job). Capped by the admin's minutes. */
    fun afterAction(activity: Activity?) {
        if (activity == null || interstitialUnit() == null || !ready.value) return
        val gap = cfg.adInterstitialMinutes * 60_000L
        if (System.currentTimeMillis() - lastShown < gap) return
        val ad = interstitial ?: run { preloadInterstitial(activity.applicationContext); return }
        interstitial = null
        ad.fullScreenContentCallback = object : FullScreenContentCallback() {
            override fun onAdDismissedFullScreenContent() { preloadInterstitial(activity.applicationContext) }
            override fun onAdFailedToShowFullScreenContent(e: com.google.android.gms.ads.AdError) { preloadInterstitial(activity.applicationContext) }
        }
        lastShown = System.currentTimeMillis()
        ad.show(activity)
    }

    /** Account → "Ad privacy choices" (required by Google where consent applies). */
    fun showPrivacyOptions(activity: Activity) = UserMessagingPlatform.showPrivacyOptionsForm(activity) { }
}

/** Adaptive banner the width of the screen. Shows nothing when ads are off, not allowed or not filled. */
@Composable
fun BannerAd(modifier: Modifier = Modifier) {
    val ready by Ads.ready.collectAsState()
    val config by AppState.config.collectAsState()
    val unit = remember(config, ready) { if (ready) Ads.bannerUnit() else null } ?: return
    val widthDp = LocalConfiguration.current.screenWidthDp
    var loaded by remember(unit) { mutableStateOf(false) }
    AndroidView(
        modifier = modifier.fillMaxWidth().then(if (loaded) Modifier.padding(vertical = 4.dp) else Modifier),
        factory = { ctx ->
            AdView(ctx).apply {
                setAdSize(AdSize.getCurrentOrientationAnchoredAdaptiveBannerAdSize(ctx, widthDp))
                adUnitId = unit
                adListener = object : AdListener() { override fun onAdLoaded() { loaded = true } }
                loadAd(Ads.request())
            }
        },
        onRelease = { it.destroy() },
    )
}

/** Native ad shaped like a result card, with a clear "Ad" label. Collapses to nothing if no ad is available. */
@Composable
fun NativeAdCard(slot: Int, modifier: Modifier = Modifier) {
    val ready by Ads.ready.collectAsState()
    val config by AppState.config.collectAsState()
    val unit = remember(config, ready) { if (ready) Ads.nativeUnit() else null } ?: return
    var ad by remember(unit, slot) { mutableStateOf<NativeAd?>(null) }
    val scheme = MaterialTheme.colorScheme
    val surface = scheme.surface.toArgb(); val outline = scheme.outlineVariant.toArgb(); val text = scheme.onSurface.toArgb()
    val sub = scheme.onSurfaceVariant.toArgb(); val primary = scheme.primary.toArgb(); val onPrimary = scheme.onPrimary.toArgb()
    val ctx = androidx.compose.ui.platform.LocalContext.current
    DisposableEffect(unit, slot) {
        var alive = true
        AdLoader.Builder(ctx, unit)
            .forNativeAd { n -> if (alive) ad = n else n.destroy() }
            .withNativeAdOptions(NativeAdOptions.Builder().setAdChoicesPlacement(NativeAdOptions.ADCHOICES_TOP_RIGHT).build())
            .build().loadAd(Ads.request())
        onDispose { alive = false; ad?.destroy(); ad = null }
    }
    val n = ad ?: return
    AndroidView(modifier = modifier.fillMaxWidth(), factory = { c -> buildNativeView(c, surface, outline, text, sub, primary, onPrimary) }, update = { v -> bind(v, n) })
}

private fun Context.dp(v: Int) = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v.toFloat(), resources.displayMetrics).toInt()

private fun buildNativeView(c: Context, surface: Int, outline: Int, text: Int, sub: Int, primary: Int, onPrimary: Int): NativeAdView {
    val root = NativeAdView(c)
    val card = LinearLayout(c).apply {
        orientation = LinearLayout.VERTICAL
        setPadding(c.dp(12), c.dp(12), c.dp(12), c.dp(12))
        background = GradientDrawable().apply { setColor(surface); cornerRadius = c.dp(20).toFloat(); setStroke(c.dp(1), outline) }
    }
    val row = LinearLayout(c).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL }
    val icon = ImageView(c).apply { layoutParams = LinearLayout.LayoutParams(c.dp(56), c.dp(56)).apply { marginEnd = c.dp(12) }; scaleType = ImageView.ScaleType.CENTER_CROP; clipToOutline = true
        background = GradientDrawable().apply { cornerRadius = c.dp(14).toFloat(); setColor(AColor.TRANSPARENT) } }
    val texts = LinearLayout(c).apply { orientation = LinearLayout.VERTICAL; layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f) }
    val label = TextView(c).apply { this.text = "Ad"; setTextColor(onPrimary); textSize = 10f; typeface = Typeface.DEFAULT_BOLD
        setPadding(c.dp(6), c.dp(1), c.dp(6), c.dp(1)); background = GradientDrawable().apply { setColor(0xFFC58A00.toInt()); cornerRadius = c.dp(6).toFloat() }
        layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { bottomMargin = c.dp(3) } }
    val headline = TextView(c).apply { setTextColor(text); textSize = 16f; typeface = Typeface.DEFAULT_BOLD; maxLines = 1; ellipsize = android.text.TextUtils.TruncateAt.END }
    val body = TextView(c).apply { setTextColor(sub); textSize = 13f; maxLines = 2; ellipsize = android.text.TextUtils.TruncateAt.END }
    val advertiser = TextView(c).apply { setTextColor(sub); textSize = 12f; maxLines = 1 }
    texts.addView(label); texts.addView(headline); texts.addView(body); texts.addView(advertiser)
    row.addView(icon); row.addView(texts)
    val media = com.google.android.gms.ads.nativead.MediaView(c).apply {
        layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, c.dp(150)).apply { topMargin = c.dp(10) }
    }
    val cta = Button(c).apply { setTextColor(onPrimary); isAllCaps = false; typeface = Typeface.DEFAULT_BOLD; textSize = 14f; stateListAnimator = null
        background = GradientDrawable().apply { setColor(primary); cornerRadius = c.dp(12).toFloat() }
        layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, c.dp(42)).apply { topMargin = c.dp(10) } }
    card.addView(row); card.addView(media); card.addView(cta)
    root.addView(card, ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
    root.headlineView = headline; root.bodyView = body; root.iconView = icon; root.advertiserView = advertiser; root.callToActionView = cta; root.mediaView = media
    return root
}

private fun bind(v: NativeAdView, n: NativeAd) {
    (v.headlineView as TextView).text = n.headline
    (v.bodyView as TextView).apply { text = n.body; visibility = if (n.body.isNullOrBlank()) android.view.View.GONE else android.view.View.VISIBLE }
    (v.advertiserView as TextView).apply { text = n.advertiser ?: n.store ?: ""; visibility = if (text.isNullOrBlank()) android.view.View.GONE else android.view.View.VISIBLE }
    (v.iconView as ImageView).apply { setImageDrawable(n.icon?.drawable); visibility = if (n.icon == null) android.view.View.GONE else android.view.View.VISIBLE }
    (v.callToActionView as Button).apply { text = n.callToAction ?: "Open"; visibility = if (n.callToAction.isNullOrBlank()) android.view.View.GONE else android.view.View.VISIBLE }
    v.mediaView?.visibility = if (n.mediaContent?.hasVideoContent() == true || n.mediaContent?.mainImage != null) android.view.View.VISIBLE else android.view.View.GONE
    v.setNativeAd(n)
}
