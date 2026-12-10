package com.resiliencetechlabs.nearby.ui.components

import android.content.Context
import android.content.Intent
import android.net.Uri
import com.resiliencetechlabs.nearby.BuildConfig
import com.resiliencetechlabs.nearby.data.AppState
import com.resiliencetechlabs.nearby.data.Catalog
import com.resiliencetechlabs.nearby.data.Hours
import com.resiliencetechlabs.nearby.data.OpenStatus
import com.resiliencetechlabs.nearby.data.Phone
import com.resiliencetechlabs.nearby.data.Place

/** Phone actions: call, WhatsApp, directions, share, open links. */
object Actions {
    private fun start(ctx: Context, i: Intent) { runCatching { ctx.startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }.onFailure { AppState.toast("No app found to open this.") } }
    fun call(ctx: Context, phone: String) = start(ctx, Intent(Intent.ACTION_DIAL, Uri.parse("tel:" + phone.replace(" ", ""))))
    fun whatsapp(ctx: Context, phone: String, name: String) {
        val cfg = AppState.config.value
        val text = cfg.whatsappGreeting.replace("{name}", name).replace("{app}", cfg.appName)
        start(ctx, Intent(Intent.ACTION_VIEW, Uri.parse("https://wa.me/${Phone.digits(phone)}?text=${Uri.encode(text)}")))
    }
    fun directions(ctx: Context, p: Place) {
        val maps = Intent(Intent.ACTION_VIEW, Uri.parse("google.navigation:q=${p.lat},${p.lng}")).setPackage("com.google.android.apps.maps")
        if (maps.resolveActivity(ctx.packageManager) != null) start(ctx, maps)
        else start(ctx, Intent(Intent.ACTION_VIEW, Uri.parse("geo:${p.lat},${p.lng}?q=${p.lat},${p.lng}(${Uri.encode(p.name)})")))
    }
    fun share(ctx: Context, p: Place) {
        val link = if (p.own) "${BuildConfig.WEB_URL}/#/p/${p.id}" else "https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lng}#map=18/${p.lat}/${p.lng}"
        val text = "${p.name} (${Catalog.name(p.category, AppState.country.value)}) on ${AppState.config.value.appName}${p.phone?.let { " · " + Phone.format(it) } ?: ""}\n$link"
        start(ctx, Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text), "Share"))
    }
    fun open(ctx: Context, url: String) = start(ctx, Intent(Intent.ACTION_VIEW, Uri.parse(url)))
    fun email(ctx: Context, to: String) = start(ctx, Intent(Intent.ACTION_SENDTO, Uri.parse("mailto:$to")))
}

fun statusOf(p: Place): OpenStatus = when {
    p.own -> Hours.status(p.hours, p.tz, AppState.country.value.hour12)
    p.hoursText == "24/7" -> OpenStatus(true, "Open 24 hours")
    !p.hoursText.isNullOrBlank() -> OpenStatus(null, "Hours: ${p.hoursText}")
    else -> OpenStatus(null, "")
}

/** The activity behind a Compose context (for full-screen ads and consent forms). */
tailrec fun android.content.Context.findActivity(): android.app.Activity? = when (this) {
    is android.app.Activity -> this
    is android.content.ContextWrapper -> baseContext.findActivity()
    else -> null
}
