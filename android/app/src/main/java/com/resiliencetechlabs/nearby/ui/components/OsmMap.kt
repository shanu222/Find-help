package com.resiliencetechlabs.nearby.ui.components

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.drawable.BitmapDrawable
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.viewinterop.AndroidView
import com.resiliencetechlabs.nearby.data.AppState
import com.resiliencetechlabs.nearby.data.Catalog
import com.resiliencetechlabs.nearby.data.Loc
import com.resiliencetechlabs.nearby.data.Place
import org.osmdroid.events.MapListener
import org.osmdroid.events.ScrollEvent
import org.osmdroid.events.ZoomEvent
import org.osmdroid.tileprovider.tilesource.ITileSource
import org.osmdroid.tileprovider.tilesource.OnlineTileSourceBase
import org.osmdroid.tileprovider.tilesource.TileSourceFactory
import org.osmdroid.util.GeoPoint
import org.osmdroid.util.MapTileIndex
import org.osmdroid.views.CustomZoomButtonsController
import org.osmdroid.views.MapView
import org.osmdroid.views.overlay.Marker
import org.osmdroid.views.overlay.Polygon

/** Lets a screen move the map (e.g. "my location"). */
class MapHandle { var view: MapView? = null
    fun center(lat: Double, lng: Double, zoom: Double? = null) { view?.controller?.let { c -> zoom?.let { c.setZoom(it) }; c.animateTo(GeoPoint(lat, lng)) } }
    fun centerPoint(): Pair<Double, Double>? = view?.mapCenter?.let { it.latitude to it.longitude }
}

/** The admin's tile address ({z}/{x}/{y}), or OpenStreetMap's standard map. */
private fun tileSource(): ITileSource {
    val url = AppState.config.value.tileUrl
    if (url.isBlank() || !url.contains("{z}")) return TileSourceFactory.MAPNIK
    return object : OnlineTileSourceBase("custom", 0, 20, 256, ".png", arrayOf(url)) {
        override fun getTileURLString(idx: Long): String = url.replace("{z}", MapTileIndex.getZoom(idx).toString())
            .replace("{x}", MapTileIndex.getX(idx).toString()).replace("{y}", MapTileIndex.getY(idx).toString())
    }
}

private val iconCache = HashMap<String, BitmapDrawable>()
/** A round pin with the category emoji. */
fun pinIcon(ctx: Context, emoji: String, color: Int, big: Boolean = false): BitmapDrawable = iconCache.getOrPut("$emoji/$color/$big") {
    val d = ctx.resources.displayMetrics.density; val s = ((if (big) 46 else 38) * d).toInt()
    val bmp = Bitmap.createBitmap(s, (s * 1.22f).toInt(), Bitmap.Config.ARGB_8888); val c = Canvas(bmp)
    val p = Paint(Paint.ANTI_ALIAS_FLAG)
    p.color = color; c.drawCircle(s / 2f, s / 2f, s / 2f - 1, p)
    val tail = android.graphics.Path().apply { moveTo(s * 0.32f, s * 0.8f); lineTo(s / 2f, s * 1.2f); lineTo(s * 0.68f, s * 0.8f); close() }
    c.drawPath(tail, p)
    p.color = android.graphics.Color.WHITE; c.drawCircle(s / 2f, s / 2f, s * 0.36f, p)
    p.textSize = s * 0.42f; p.textAlign = Paint.Align.CENTER
    c.drawText(emoji, s / 2f, s / 2f - (p.descent() + p.ascent()) / 2, p)
    BitmapDrawable(ctx.resources, bmp)
}

@Composable
fun OsmMap(
    modifier: Modifier,
    centerLat: Double, centerLng: Double, zoom: Double = 15.0,
    places: List<Place> = emptyList(), me: Loc? = null, radiusKm: Double? = null,
    brand: Color, handle: MapHandle? = null,
    onPlace: ((Place) -> Unit)? = null, onMoved: ((Double, Double) -> Unit)? = null,
) {
    val ctx = LocalContext.current
    val map = remember {
        MapView(ctx).apply {
            setTileSource(tileSource()); setMultiTouchControls(true); isTilesScaledToDpi = true
            zoomController.setVisibility(CustomZoomButtonsController.Visibility.NEVER)
            minZoomLevel = 3.0; maxZoomLevel = 19.5
            controller.setZoom(zoom); controller.setCenter(GeoPoint(centerLat, centerLng))
        }
    }
    LaunchedEffect(handle) { handle?.view = map }
    DisposableEffect(Unit) { map.onResume(); onDispose { map.onPause(); map.onDetach(); if (handle?.view === map) handle.view = null } }
    val moved = rememberUpdatedState(onMoved)
    DisposableEffect(Unit) {
        val l = object : MapListener {
            override fun onScroll(event: ScrollEvent?): Boolean { moved.value?.invoke(map.mapCenter.latitude, map.mapCenter.longitude); return false }
            override fun onZoom(event: ZoomEvent?): Boolean { moved.value?.invoke(map.mapCenter.latitude, map.mapCenter.longitude); return false }
        }
        map.addMapListener(l)
        onDispose { map.removeMapListener(l) }
    }
    AndroidView(factory = { map }, modifier = modifier, update = { m ->
        m.overlays.clear()
        if (radiusKm != null) m.overlays.add(Polygon(m).apply {
            points = Polygon.pointsAsCircle(GeoPoint(centerLat, centerLng), radiusKm * 1000)
            fillPaint.color = brand.copy(alpha = 0.12f).toArgb(); outlinePaint.color = brand.toArgb(); outlinePaint.strokeWidth = 3f
            setOnClickListener { _, _, _ -> false }
        })
        me?.let { l -> m.overlays.add(Marker(m).apply {
            position = GeoPoint(l.lat, l.lng); setAnchor(Marker.ANCHOR_CENTER, Marker.ANCHOR_CENTER); title = "You"
            icon = pinIcon(ctx, "•", android.graphics.Color.rgb(26, 115, 232)); setOnMarkerClickListener { _, _ -> true }
        }) }
        for (p in places.take(150)) m.overlays.add(Marker(m).apply {
            position = GeoPoint(p.lat, p.lng); setAnchor(Marker.ANCHOR_CENTER, Marker.ANCHOR_BOTTOM); title = p.name
            icon = pinIcon(ctx, Catalog.icon(p.category), if (p.own) brand.toArgb() else android.graphics.Color.rgb(90, 104, 99))
            setOnMarkerClickListener { _, _ -> onPlace?.invoke(p); true }
        })
        m.invalidate()
    })
}
