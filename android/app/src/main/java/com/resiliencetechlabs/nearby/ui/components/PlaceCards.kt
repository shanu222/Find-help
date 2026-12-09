package com.resiliencetechlabs.nearby.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Bookmark
import androidx.compose.material.icons.outlined.BookmarkBorder
import androidx.compose.material.icons.outlined.Call
import androidx.compose.material.icons.outlined.Directions
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import com.resiliencetechlabs.nearby.data.Api
import com.resiliencetechlabs.nearby.data.AppState
import com.resiliencetechlabs.nearby.data.Catalog
import com.resiliencetechlabs.nearby.data.Place
import com.resiliencetechlabs.nearby.ui.theme.Closed
import com.resiliencetechlabs.nearby.ui.theme.Gold
import com.resiliencetechlabs.nearby.ui.theme.Open
import com.resiliencetechlabs.nearby.ui.theme.Verified

@Composable
fun PlaceThumb(p: Place, size: androidx.compose.ui.unit.Dp, modifier: Modifier = Modifier) {
    Box(modifier.size(size).clip(MaterialTheme.shapes.medium).background(MaterialTheme.colorScheme.primaryContainer), contentAlignment = Alignment.Center) {
        val ph = p.photos.firstOrNull()
        if (ph != null) AsyncImage(model = Api.photoUrl(ph), contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize())
        else Text(Catalog.icon(p.category), fontSize = (size.value * 0.42f).sp)
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun PlaceCard(p: Place, onOpen: () -> Unit) {
    val ctx = LocalContext.current
    val country by AppState.country.collectAsState()
    val saved by AppState.saved.collectAsState()
    val isSaved = saved.any { it.id == p.id }
    val st = statusOf(p)
    val scheme = MaterialTheme.colorScheme
    Column(
        Modifier.fillMaxWidth().clip(MaterialTheme.shapes.large).background(scheme.surface)
            .border(1.dp, scheme.outlineVariant, MaterialTheme.shapes.large).clickable(onClick = onOpen).padding(12.dp),
    ) {
        Row {
            PlaceThumb(p, 84.dp)
            Spacer(Modifier.width(12.dp))
            Column(Modifier.weight(1f)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(p.name, style = MaterialTheme.typography.titleMedium, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f, fill = false))
                    if (p.verified) Text(" ✔", color = Verified, fontWeight = FontWeight.Bold)
                }
                Text(
                    listOfNotNull(Catalog.name(p.category, country), p.distance?.let { AppState.distText(it) }).joinToString(" · "),
                    color = scheme.onSurfaceVariant, fontSize = 13.sp, maxLines = 1,
                )
                Spacer(Modifier.height(4.dp))
                FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    if (st.label.isNotBlank()) Text(st.label, color = when (st.open) { true -> Open; false -> Closed; else -> scheme.onSurfaceVariant }, fontSize = 12.5.sp, fontWeight = FontWeight.SemiBold, maxLines = 1)
                    Stars(p.rating, p.reviews)
                }
                Spacer(Modifier.height(4.dp))
                FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    if (p.available) Badge("● Available now", Open.copy(alpha = 0.14f), Open)
                    if (p.featured) Badge("⭐ Featured", Gold.copy(alpha = 0.18f), Color(0xFF8A6500))
                    if (p.own) Badge("✓ On ${AppState.config.value.appName}", scheme.primaryContainer, scheme.onPrimaryContainer)
                    if (p.isWorker) Badge("Comes to you${p.serviceKm?.let { " · " + AppState.rangeText(it) } ?: ""}", Color(0xFFFFF4E0), Color(0xFF8A5300))
                }
            }
        }
        Spacer(Modifier.height(10.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            val phone = p.phone
            if (phone != null) CardAction(Icons.Outlined.Call, "Call", Modifier.weight(1f)) { Actions.call(ctx, phone) }
            val wa = p.whatsapp ?: (if (p.own) p.phone else null)
            if (wa != null) CardAction(null, "WhatsApp", Modifier.weight(1f), green = true) { Actions.whatsapp(ctx, wa, p.name) }
            CardAction(Icons.Outlined.Directions, "Directions", Modifier.weight(1f)) { Actions.directions(ctx, p) }
            CardAction(if (isSaved) Icons.Filled.Bookmark else Icons.Outlined.BookmarkBorder, null, Modifier) { AppState.toggleSave(p) }
        }
    }
}

@Composable
private fun CardAction(icon: ImageVector?, label: String?, modifier: Modifier, green: Boolean = false, onClick: () -> Unit) {
    val scheme = MaterialTheme.colorScheme
    val bg = if (green) Color(0xFF25D366).copy(alpha = 0.13f) else scheme.surfaceVariant
    val fg = if (green) Color(0xFF0E8A43) else scheme.onSurface
    Row(
        modifier.height(40.dp).clip(RoundedCornerShape(12.dp)).background(bg).clickable(onClick = onClick).padding(horizontal = 12.dp),
        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.Center,
    ) {
        if (icon != null) Icon(icon, contentDescription = label ?: "Save", tint = fg, modifier = Modifier.size(18.dp))
        if (icon != null && label != null) Spacer(Modifier.width(6.dp))
        if (label != null) Text(label, color = fg, fontWeight = FontWeight.Bold, fontSize = 13.sp, maxLines = 1)
    }
}

@Composable
fun MiniCard(p: Place, onOpen: () -> Unit) {
    val country by AppState.country.collectAsState()
    Column(
        Modifier.width(158.dp).clip(MaterialTheme.shapes.large).background(MaterialTheme.colorScheme.surface)
            .border(1.dp, MaterialTheme.colorScheme.outlineVariant, MaterialTheme.shapes.large).clickable(onClick = onOpen).padding(8.dp),
    ) {
        Box {
            PlaceThumb(p, 142.dp, Modifier.height(96.dp))
            if (p.available) Badge("● Available", Open, Color.White, Modifier.align(Alignment.BottomStart).padding(6.dp))
        }
        Spacer(Modifier.height(6.dp))
        Text(p.name + if (p.verified) " ✔" else "", fontWeight = FontWeight.Bold, fontSize = 13.5.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
        Text(listOfNotNull(Catalog.name(p.category, country), p.distance?.let { AppState.distText(it) }).joinToString(" · "), fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1, overflow = TextOverflow.Ellipsis)
        Stars(p.rating, p.reviews)
    }
}
