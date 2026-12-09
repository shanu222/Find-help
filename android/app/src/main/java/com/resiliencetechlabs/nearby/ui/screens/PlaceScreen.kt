package com.resiliencetechlabs.nearby.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.filled.Bookmark
import androidx.compose.material.icons.outlined.BookmarkBorder
import androidx.compose.material.icons.outlined.Call
import androidx.compose.material.icons.outlined.Directions
import androidx.compose.material.icons.outlined.Edit
import androidx.compose.material.icons.outlined.Flag
import androidx.compose.material.icons.outlined.Language
import androidx.compose.material.icons.outlined.Share
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.IconButtonDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.navigation.NavHostController
import coil.compose.AsyncImage
import com.resiliencetechlabs.nearby.data.Api
import com.resiliencetechlabs.nearby.data.AppState
import com.resiliencetechlabs.nearby.data.Catalog
import com.resiliencetechlabs.nearby.data.Hours
import com.resiliencetechlabs.nearby.data.Phone
import com.resiliencetechlabs.nearby.data.Place
import com.resiliencetechlabs.nearby.data.Repo
import com.resiliencetechlabs.nearby.data.Review
import com.resiliencetechlabs.nearby.ui.R
import com.resiliencetechlabs.nearby.ui.components.Actions
import com.resiliencetechlabs.nearby.ui.components.Badge
import com.resiliencetechlabs.nearby.ui.components.EmptyState
import com.resiliencetechlabs.nearby.ui.components.OsmMap
import com.resiliencetechlabs.nearby.ui.components.Shimmer
import com.resiliencetechlabs.nearby.ui.components.Stars
import com.resiliencetechlabs.nearby.ui.components.statusOf
import com.resiliencetechlabs.nearby.ui.go
import com.resiliencetechlabs.nearby.ui.theme.Closed
import com.resiliencetechlabs.nearby.ui.theme.Gold
import com.resiliencetechlabs.nearby.ui.theme.Open
import com.resiliencetechlabs.nearby.ui.theme.Verified
import kotlinx.coroutines.launch

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun PlaceScreen(nav: NavHostController, id: String) {
    val ctx = LocalContext.current; val scope = rememberCoroutineScope()
    val country by AppState.country.collectAsState()
    val saved by AppState.saved.collectAsState()
    val user by AppState.user.collectAsState()
    val loc by AppState.location.collectAsState()
    var place by remember { mutableStateOf(AppState.items[id] ?: saved.firstOrNull { it.id == id }) }
    var reviews by remember { mutableStateOf<List<Review>>(emptyList()) }
    var error by remember { mutableStateOf<String?>(null) }
    var reload by remember { mutableIntStateOf(0) }
    var showReview by remember { mutableStateOf(false) }
    var showReport by remember { mutableStateOf(false) }
    val ownListing = place?.own ?: id.all { it.isDigit() }

    LaunchedEffect(id, reload) {
        if (!ownListing) return@LaunchedEffect
        runCatching { Repo.place(id) }.onSuccess { (p, r) ->
            val d = loc?.let { com.resiliencetechlabs.nearby.data.distanceKm(it.lat, it.lng, p.lat, p.lng) }
            place = p.copy(distance = d ?: p.distance); reviews = r; error = null
        }.onFailure { if (place == null) error = it.message }
    }
    LaunchedEffect(place?.id) { place?.let { AppState.addViewed(it) } }

    val p = place
    if (p == null) {
        Column(Modifier.fillMaxSize().statusBarsPadding()) {
            IconButton({ nav.popBackStack() }) { Icon(Icons.AutoMirrored.Outlined.ArrowBack, "Back") }
            if (error != null) EmptyState("😕", "Couldn't open this place", error!!, "Try again", { reload++ })
            else Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) { Shimmer(220.dp); Shimmer(28.dp); Shimmer(90.dp) }
        }
        return
    }
    val scheme = MaterialTheme.colorScheme
    val st = statusOf(p)
    val isSaved = saved.any { it.id == p.id }

    Box(Modifier.fillMaxSize()) {
        Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState())) {
            // ----- photos -----
            Box(Modifier.fillMaxWidth().height(260.dp).background(scheme.primaryContainer)) {
                if (p.photos.isNotEmpty()) {
                    val pager = rememberPagerState { p.photos.size }
                    HorizontalPager(pager, Modifier.fillMaxSize()) { i -> AsyncImage(Api.photoUrl(p.photos[i]), null, Modifier.fillMaxSize(), contentScale = ContentScale.Crop) }
                    if (p.photos.size > 1) Row(Modifier.align(Alignment.BottomCenter).padding(10.dp)) {
                        p.photos.indices.forEach { i -> Box(Modifier.padding(3.dp).size(7.dp).clip(CircleShape).background(if (i == pager.currentPage) Color.White else Color.White.copy(alpha = 0.5f))) }
                    }
                } else Text(Catalog.icon(p.category), fontSize = 96.sp, modifier = Modifier.align(Alignment.Center))
            }
            Column(Modifier.padding(20.dp)) {
                FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Badge("${Catalog.icon(p.category)} ${Catalog.name(p.category, country)}", scheme.surfaceVariant, scheme.onSurface)
                    if (p.verified) Badge("✔ Verified", Verified.copy(alpha = 0.12f), Verified)
                    if (p.featured) Badge("⭐ Featured", Gold.copy(alpha = 0.18f), Color(0xFF8A6500))
                    if (p.available) Badge("● Available now", Open.copy(alpha = 0.14f), Open)
                    if (p.isWorker) Badge("🛵 Comes to you" + (p.serviceKm?.let { " · up to " + AppState.rangeText(it) } ?: ""), Color(0xFFFFF4E0), Color(0xFF8A5300))
                }
                Spacer(Modifier.height(10.dp))
                Text(p.name, style = MaterialTheme.typography.headlineSmall)
                Spacer(Modifier.height(4.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    if (st.label.isNotBlank()) { Text(st.label, color = when (st.open) { true -> Open; false -> Closed; else -> scheme.onSurfaceVariant }, fontWeight = FontWeight.SemiBold); Spacer(Modifier.width(10.dp)) }
                    p.distance?.let { Text(AppState.distText(it) + " away", color = scheme.onSurfaceVariant) }
                }
                Spacer(Modifier.height(4.dp)); Stars(p.rating, p.reviews)
                if (p.priceLevel != null && p.priceLevel > 0) Text(AppState.priceLabels()[p.priceLevel], color = scheme.onSurfaceVariant, fontSize = 13.sp)

                // ----- main actions -----
                Spacer(Modifier.height(16.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    p.phone?.let { ph -> Button({ Actions.call(ctx, ph) }, Modifier.weight(1f).height(50.dp)) { Icon(Icons.Outlined.Call, null); Spacer(Modifier.width(6.dp)); Text("Call", fontWeight = FontWeight.Bold) } }
                    (p.whatsapp ?: if (p.own) p.phone else null)?.let { wa ->
                        Button({ Actions.whatsapp(ctx, wa, p.name) }, Modifier.weight(1f).height(50.dp), colors = androidx.compose.material3.ButtonDefaults.buttonColors(containerColor = Color(0xFF25D366), contentColor = Color.White)) { Text("WhatsApp", fontWeight = FontWeight.Bold) }
                    }
                    if (p.phone == null) FilledTonalButton({ Actions.directions(ctx, p) }, Modifier.weight(1f).height(50.dp)) { Icon(Icons.Outlined.Directions, null); Spacer(Modifier.width(6.dp)); Text("Directions") }
                }
                Spacer(Modifier.height(12.dp))
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceEvenly) {
                    if (p.phone != null) RoundAction(Icons.Outlined.Directions, "Directions") { Actions.directions(ctx, p) }
                    RoundAction(if (isSaved) Icons.Filled.Bookmark else Icons.Outlined.BookmarkBorder, if (isSaved) "Saved" else "Save") { AppState.toggleSave(p) }
                    RoundAction(Icons.Outlined.Share, "Share") { Actions.share(ctx, p) }
                    p.website?.let { w -> RoundAction(Icons.Outlined.Language, "Website") { Actions.open(ctx, w) } }
                    if (p.own && !p.mine) RoundAction(Icons.Outlined.Flag, "Report") { if (AppState.signedIn()) showReport = true else nav.go(R.auth("Sign in to report a listing")) }
                    if (p.mine) RoundAction(Icons.Outlined.Edit, "Edit") { nav.go(R.add(p.id)) }
                }

                if (p.description.isNotBlank()) { Section("About"); Text(p.description, style = MaterialTheme.typography.bodyLarge) }

                // ----- contact & location -----
                Section("Contact & location")
                p.phone?.let { InfoLine("📞", Phone.format(it)) { Actions.call(ctx, it) } }
                p.whatsapp?.let { InfoLine("💬", "WhatsApp " + Phone.format(it)) { Actions.whatsapp(ctx, it, p.name) } }
                val addr = listOf(p.address, p.city).filter { it.isNotBlank() }.joinToString(", ")
                if (addr.isNotBlank()) InfoLine("📍", addr) { Actions.directions(ctx, p) }
                Spacer(Modifier.height(8.dp))
                Box(Modifier.fillMaxWidth().height(170.dp).clip(MaterialTheme.shapes.large)) {
                    OsmMap(Modifier.fillMaxSize(), p.lat, p.lng, 16.0, listOf(p), me = loc, brand = scheme.primary, onPlace = { Actions.directions(ctx, p) })
                }

                // ----- hours -----
                if (p.own && p.hours != null && p.hours.isNotEmpty()) {
                    Section("Opening hours")
                    val today = Hours.today(p.tz)
                    Hours.weekOrder(country.firstDay).forEach { d ->
                        val slots = Hours.slots(p.hours, d)
                        Row(Modifier.fillMaxWidth().padding(vertical = 5.dp)) {
                            Text(Hours.DAY_NAMES[d] ?: d, Modifier.weight(1f), fontWeight = if (d == today) FontWeight.Bold else FontWeight.Normal)
                            Text(if (slots.isEmpty()) "Closed" else slots.joinToString(", ") { "${Hours.fmt(it.first, country.hour12)} – ${Hours.fmt(it.second, country.hour12)}" },
                                fontWeight = if (d == today) FontWeight.Bold else FontWeight.Normal, color = if (slots.isEmpty()) Closed else scheme.onSurface)
                        }
                    }
                } else if (!p.hoursText.isNullOrBlank()) { Section("Opening hours"); Text(p.hoursText) }

                // ----- reviews -----
                if (p.own) {
                    Section("Reviews")
                    if (!p.mine) OutlinedButtonWide("✍️  Write a review") { if (AppState.signedIn()) showReview = true else nav.go(R.auth("Sign in to write a review")) }
                    if (reviews.isEmpty()) Text("No reviews yet. Be the first to share your experience.", color = scheme.onSurfaceVariant, modifier = Modifier.padding(vertical = 8.dp))
                    reviews.forEach { r ->
                        Column(Modifier.padding(vertical = 10.dp)) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Box(Modifier.size(34.dp).clip(CircleShape).background(scheme.primaryContainer), contentAlignment = Alignment.Center) { Text(r.name.take(1).uppercase(), fontWeight = FontWeight.Bold) }
                                Spacer(Modifier.width(10.dp))
                                Column(Modifier.weight(1f)) { Text(r.name + if (r.mine) " (you)" else "", fontWeight = FontWeight.Bold); Text("★".repeat(r.rating) + "☆".repeat(5 - r.rating), color = Gold) }
                                Text(r.createdAt.take(10), fontSize = 12.sp, color = scheme.onSurfaceVariant)
                            }
                            if (r.text.isNotBlank()) Text(r.text, modifier = Modifier.padding(top = 6.dp))
                        }
                        HorizontalDivider()
                    }
                } else {
                    Spacer(Modifier.height(16.dp))
                    Text("Public map listing from OpenStreetMap. Is this your business? List it on ${AppState.config.value.appName} to add photos, hours and get reviews.", fontSize = 13.sp, color = scheme.onSurfaceVariant)
                    TextButton({ nav.go(R.add()) }) { Text("List my business") }
                }
                Spacer(Modifier.height(40.dp))
            }
        }
        IconButton({ nav.popBackStack() }, Modifier.statusBarsPadding().padding(8.dp), colors = IconButtonDefaults.iconButtonColors(containerColor = scheme.surface.copy(alpha = 0.9f))) {
            Icon(Icons.AutoMirrored.Outlined.ArrowBack, "Back")
        }
    }

    if (showReview) ReviewDialog({ showReview = false }) { rating, text ->
        scope.launch {
            runCatching { Repo.review(p.id, rating, text) }.onSuccess { showReview = false; AppState.toast("Thanks for your review!"); reload++ }.onFailure { AppState.toast(it.message ?: "Could not post review.") }
        }
    }
    if (showReport) ReportDialog({ showReport = false }) { reason ->
        scope.launch { runCatching { Repo.report(p.id, reason) }.onSuccess { showReport = false; AppState.toast("Thanks. Our team will check it.") }.onFailure { AppState.toast(it.message ?: "Could not send.") } }
    }
}

@Composable private fun Section(t: String) { Spacer(Modifier.height(22.dp)); Text(t, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold); Spacer(Modifier.height(8.dp)) }

@Composable private fun InfoLine(icon: String, text: String, onClick: () -> Unit) {
    Row(Modifier.fillMaxWidth().clip(MaterialTheme.shapes.small).clickable(onClick = onClick).padding(vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
        Text(icon, fontSize = 18.sp); Spacer(Modifier.width(12.dp)); Text(text)
    }
}

@Composable private fun OutlinedButtonWide(t: String, onClick: () -> Unit) =
    androidx.compose.material3.OutlinedButton(onClick, Modifier.fillMaxWidth().height(48.dp)) { Text(t, fontWeight = FontWeight.Bold) }

@Composable
private fun RoundAction(icon: ImageVector, label: String, onClick: () -> Unit) {
    Column(Modifier.clip(MaterialTheme.shapes.medium).clickable(onClick = onClick).padding(6.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Box(Modifier.size(46.dp).clip(CircleShape).background(MaterialTheme.colorScheme.surfaceVariant), contentAlignment = Alignment.Center) { Icon(icon, label, tint = MaterialTheme.colorScheme.primary) }
        Spacer(Modifier.height(4.dp)); Text(label, fontSize = 12.sp)
    }
}

@Composable
private fun ReviewDialog(onDismiss: () -> Unit, onSend: (Int, String) -> Unit) {
    var rating by remember { mutableIntStateOf(0) }; var text by remember { mutableStateOf("") }
    AlertDialog(onDismissRequest = onDismiss, title = { Text("Your review") }, text = {
        Column {
            Row(Modifier.horizontalScroll(rememberScrollState())) { (1..5).forEach { i -> Text(if (i <= rating) "★" else "☆", fontSize = 38.sp, color = Gold, modifier = Modifier.clickable { rating = i }.padding(2.dp)) } }
            OutlinedTextField(text, { if (it.length <= 500) text = it }, Modifier.fillMaxWidth(), placeholder = { Text("What was it like? (optional)") }, minLines = 3)
        }
    }, confirmButton = { Button({ onSend(rating, text.trim()) }, enabled = rating > 0) { Text("Post") } }, dismissButton = { TextButton(onDismiss) { Text("Cancel") } })
}

@Composable
private fun ReportDialog(onDismiss: () -> Unit, onSend: (String) -> Unit) {
    val reasons = listOf("Wrong phone number", "Closed permanently", "Wrong location", "Fake or spam", "Rude or unsafe", "Other")
    var pick by remember { mutableStateOf(reasons[0]) }
    AlertDialog(onDismissRequest = onDismiss, title = { Text("Report this listing") }, text = {
        Column { reasons.forEach { r -> Row(Modifier.fillMaxWidth().clickable { pick = r }, verticalAlignment = Alignment.CenterVertically) { RadioButton(pick == r, { pick = r }); Text(r) } } }
    }, confirmButton = { Button({ onSend(pick) }) { Text("Send") } }, dismissButton = { TextButton(onDismiss) { Text("Cancel") } })
}
