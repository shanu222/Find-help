package com.resiliencetechlabs.nearby.ui.screens

import android.net.Uri
import androidx.compose.animation.AnimatedContent
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.outlined.Close
import androidx.compose.material.icons.outlined.MyLocation
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material3.Button
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Slider
import androidx.compose.material3.SmallFloatingActionButton
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableDoubleStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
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
import com.resiliencetechlabs.nearby.data.jsonOf
import com.resiliencetechlabs.nearby.data.str
import com.resiliencetechlabs.nearby.data.s
import com.resiliencetechlabs.nearby.ui.R
import com.resiliencetechlabs.nearby.ui.components.AllCategoriesSheet
import com.resiliencetechlabs.nearby.ui.components.Ads
import com.resiliencetechlabs.nearby.ui.components.findActivity
import com.resiliencetechlabs.nearby.ui.components.CategoryTile
import com.resiliencetechlabs.nearby.ui.components.EmptyState
import com.resiliencetechlabs.nearby.ui.components.MapHandle
import com.resiliencetechlabs.nearby.ui.components.OsmMap
import com.resiliencetechlabs.nearby.ui.components.Photos
import com.resiliencetechlabs.nearby.ui.components.rememberLocate
import com.resiliencetechlabs.nearby.ui.components.rememberPhotoPicker
import com.resiliencetechlabs.nearby.ui.go
import kotlinx.coroutines.launch
import java.util.TimeZone

private val STEPS = listOf("Type", "Details", "Contact", "Location", "Hours", "Photos")
private val TIMES = (0 until 48).map { "%02d:%02d".format(it / 2, (it % 2) * 30) } + "23:59"

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AddListingScreen(nav: NavHostController, editId: String?) {
    val user by AppState.user.collectAsState()
    if (user == null) { AuthScreen(nav, "Sign in to list your business. It's free.") ; return }
    if (AppState.needsVerify()) {
        Column(Modifier.fillMaxSize()) {
            IconButton({ nav.popBackStack() }, Modifier.padding(8.dp)) { Icon(Icons.AutoMirrored.Outlined.ArrowBack, "Back") }
            EmptyState("📧", "Verify your email first", "We sent a code to ${user?.email}. Verify it, then come back to list your business.", "Enter code", { nav.go(R.auth()) })
        }
        return
    }
    val ctx = LocalContext.current; val scope = rememberCoroutineScope()
    val country by AppState.country.collectAsState()
    val config by AppState.config.collectAsState()
    val start = AppState.location.value
    var loaded by remember { mutableStateOf(editId == null) }
    var step by remember { mutableIntStateOf(0) }
    var kind by remember { mutableStateOf("shop") }
    var category by remember { mutableStateOf<String?>(null) }
    var name by remember { mutableStateOf("") }
    var description by remember { mutableStateOf("") }
    var price by remember { mutableIntStateOf(0) }
    var phone by remember { mutableStateOf(user?.phone?.let { Phone.format(it) } ?: "") }
    var waSame by remember { mutableStateOf(true) }
    var whatsapp by remember { mutableStateOf("") }
    var website by remember { mutableStateOf("") }
    var address by remember { mutableStateOf("") }
    var city by remember { mutableStateOf("") }
    var lat by remember { mutableDoubleStateOf(start?.lat ?: 0.0) }
    var lng by remember { mutableDoubleStateOf(start?.lng ?: 0.0) }
    var serviceKm by remember { mutableDoubleStateOf(10.0) }
    val hours = remember { mutableStateMapOf<String, Pair<String, String>>().apply { Hours.DAYS.take(6).forEach { put(it, "09:00" to "18:00") } } }
    var allDay by remember { mutableStateOf(false) }
    val photos = remember { mutableStateListOf<String>() }
    var uploading by remember { mutableIntStateOf(0) }
    var busy by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    var showCats by remember { mutableStateOf(false) }
    var catQuery by remember { mutableStateOf("") }
    val maxPhotos = config.limit("maxPhotos", 6)

    LaunchedEffect(editId) {
        if (editId == null) return@LaunchedEffect
        runCatching { Repo.place(editId).first }.onSuccess { p ->
            kind = p.kind; category = p.category; name = p.name; description = p.description; price = p.priceLevel ?: 0
            phone = Phone.format(p.phone); waSame = p.whatsapp == null || p.whatsapp == p.phone; whatsapp = Phone.format(p.whatsapp)
            website = p.website ?: ""; address = p.address; city = p.city; lat = p.lat; lng = p.lng; serviceKm = p.serviceKm ?: 10.0
            hours.clear(); Hours.DAYS.forEach { d -> Hours.slots(p.hours, d).firstOrNull()?.let { hours[d] = it } }
            allDay = Hours.DAYS.all { hours[it] == ("00:00" to "23:59") }
            photos.clear(); photos.addAll(p.photos); loaded = true
        }.onFailure { error = it.message; loaded = true }
    }
    val picker = rememberPhotoPicker(multi = true) { uris: List<Uri> ->
        uris.take(maxPhotos - photos.size).forEach { u ->
            uploading++
            scope.launch { runCatching { Api.upload(Photos.compress(ctx, u)) }.onSuccess { photos += it }.onFailure { AppState.toast(it.message ?: "Upload failed") }; uploading-- }
        }
    }

    fun check(s: Int): String? = when (s) {
        0 -> if (category == null) "Choose a category." else null
        1 -> if (name.trim().length < 2) "Enter the business or your name." else null
        2 -> if (Phone.normalize(phone, country.cc) == null) "Enter a valid phone number, e.g. ${Phone.example(country.cc)}"
             else if (!waSame && whatsapp.isNotBlank() && Phone.normalize(whatsapp, country.cc) == null) "Enter a valid WhatsApp number."
             else if (website.isNotBlank() && !website.trim().startsWith("http")) "Website must start with https://" else null
        3 -> if (lat == 0.0 && lng == 0.0) "Place the pin on the map where your business is." else null
        5 -> if (uploading > 0) "Wait for photos to finish uploading." else null
        else -> null
    }
    fun submit() {
        error = (0..5).firstNotNullOfOrNull { check(it) }; if (error != null) return
        busy = true
        val body = jsonOf(
            "kind" to kind, "category" to category, "name" to name.trim(), "description" to description.trim(), "price_level" to price,
            "phone" to Phone.normalize(phone, country.cc), "whatsapp" to (if (waSame) null else Phone.normalize(whatsapp, country.cc)),
            "website" to website.trim().ifBlank { null }, "address" to address.trim(), "city" to city.trim(), "lat" to lat, "lng" to lng,
            "service_km" to (if (kind == "worker") serviceKm else 0.0), "country" to country.cc, "tz" to TimeZone.getDefault().id,
            "hours" to Hours.DAYS.associateWith { d -> if (allDay) listOf(listOf("00:00", "23:59")) else hours[d]?.let { listOf(listOf(it.first, it.second)) } ?: emptyList() },
            "photos" to photos.toList(),
        )
        scope.launch {
            runCatching { Repo.saveListing(editId, body) }.onSuccess { p: Place ->
                AppState.remember(listOf(p))
                AppState.toast(if (p.status == "pending") "Sent! It goes live after a quick check." else if (editId != null) "Saved ✓" else "🎉 You're live on ${config.appName}!")
                nav.popBackStack(); if (editId == null) nav.go(R.place(p.id))
                if (editId == null) Ads.afterAction(ctx.findActivity())
            }.onFailure { error = it.message }
            busy = false
        }
    }

    if (!loaded) { Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) { CircularProgressIndicator() }; return }
    val scheme = MaterialTheme.colorScheme
    Column(Modifier.fillMaxSize().imePadding()) {
        TopAppBar(title = { Text(if (editId != null) "Edit listing" else "List your business", fontWeight = FontWeight.Bold) },
            navigationIcon = { IconButton({ if (step > 0) step-- else nav.popBackStack() }) { Icon(Icons.AutoMirrored.Outlined.ArrowBack, "Back") } })
        LinearProgressIndicator({ (step + 1) / STEPS.size.toFloat() }, Modifier.fillMaxWidth().padding(horizontal = 20.dp))
        Text("Step ${step + 1} of ${STEPS.size} · ${STEPS[step]}", fontSize = 13.sp, color = scheme.onSurfaceVariant, modifier = Modifier.padding(horizontal = 20.dp, vertical = 8.dp))
        AnimatedContent(step, Modifier.weight(1f), label = "step") { s ->
            Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState(), enabled = s != 3).padding(horizontal = 20.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                when (s) {
                    0 -> {
                        H("What are you listing?")
                        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            Option("🏪", "A shop or place", "Customers come to you", kind == "shop", Modifier.weight(1f)) { kind = "shop" }
                            if (config.feature("workers")) Option("🛵", "A skilled worker", "You go to customers", kind == "worker", Modifier.weight(1f)) { kind = "worker" }
                        }
                        H("Category")
                        OutlinedTextField(catQuery, { catQuery = it }, Modifier.fillMaxWidth(), placeholder = { Text("e.g. electrician, bakery, clinic") }, leadingIcon = { Icon(Icons.Outlined.Search, null) }, singleLine = true, shape = MaterialTheme.shapes.large)
                        val list = if (catQuery.isBlank()) (listOfNotNull(category) + country.popular + Catalog.visible().filter { if (kind == "worker") it.mobile else !it.mobile }.map { it.id }).distinct().filter { Catalog[it] != null }.take(16)
                            else Catalog.match(catQuery, country).map { it.id }.take(16)
                        list.chunked(4).forEach { r -> Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            r.forEach { id -> Box(Modifier.weight(1f).then(if (category == id) Modifier.border(2.dp, scheme.primary, MaterialTheme.shapes.large) else Modifier)) {
                                CategoryTile(Catalog.icon(id), Catalog.name(id, country)) { category = id } } }
                            repeat(4 - r.size) { Spacer(Modifier.weight(1f)) } } }
                        TextButton({ showCats = true }) { Text("See all ${Catalog.visible().size} categories") }
                        category?.let { Text("Selected: ${Catalog.icon(it)} ${Catalog.name(it, country)}", fontWeight = FontWeight.Bold, color = scheme.primary) }
                    }
                    1 -> {
                        H(if (kind == "worker") "Your name or business name" else "Business name")
                        OutlinedTextField(name, { if (it.length <= 60) name = it }, Modifier.fillMaxWidth(), placeholder = { Text(if (kind == "worker") "e.g. Ali Electric Works" else "e.g. City Pharmacy") }, singleLine = true, shape = MaterialTheme.shapes.medium)
                        H("Describe what you offer")
                        OutlinedTextField(description, { if (it.length <= 600) description = it }, Modifier.fillMaxWidth(), placeholder = { Text("Services, specialities, years of experience, languages…") }, minLines = 4, shape = MaterialTheme.shapes.medium,
                            supportingText = { Text("${description.length}/600") })
                        if (config.aiWrite && config.feature("aiWrite")) {
                            var writing by remember { mutableStateOf(false) }
                            OutlinedButton({ writing = true; scope.launch {
                                runCatching { Repo.aiDescribe(name, category ?: "", kind, description) }.onSuccess { if (it.isNotBlank()) description = it.take(600) }.onFailure { AppState.toast(it.message ?: "") }; writing = false
                            } }, enabled = !writing && name.isNotBlank()) { if (writing) CircularProgressIndicator(Modifier.size(16.dp), strokeWidth = 2.dp) else Text("✨  Write it for me") }
                        }
                        H("Price range (optional)")
                        Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            AppState.priceLabels().forEachIndexed { i, l -> FilterChip(price == i, { price = i }, { Text(if (i == 0) "Don't show" else l) }) }
                        }
                    }
                    2 -> {
                        H("Phone number")
                        OutlinedTextField(phone, { phone = it }, Modifier.fillMaxWidth(), placeholder = { Text(Phone.example(country.cc)) }, singleLine = true, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone), shape = MaterialTheme.shapes.medium,
                            prefix = { Text(country.flag + " ") }, supportingText = { Text("Customers will call this number.") })
                        Row(verticalAlignment = Alignment.CenterVertically) { Checkbox(waSame, { waSame = it }); Text("WhatsApp is on this number") }
                        if (!waSame) OutlinedTextField(whatsapp, { whatsapp = it }, Modifier.fillMaxWidth(), label = { Text("WhatsApp number (optional)") }, singleLine = true, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone), shape = MaterialTheme.shapes.medium)
                        OutlinedTextField(website, { website = it }, Modifier.fillMaxWidth(), label = { Text("Website or Facebook page (optional)") }, placeholder = { Text("https://") }, singleLine = true, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Uri), shape = MaterialTheme.shapes.medium)
                    }
                    3 -> PinStep(lat, lng, kind == "worker", serviceKm, { la, ln -> lat = la; lng = ln }, { serviceKm = it },
                        address, { address = it }, city, { city = it })
                    4 -> {
                        H("When are you open?")
                        Row(verticalAlignment = Alignment.CenterVertically) { Text("Open 24 hours, every day", Modifier.weight(1f), fontWeight = FontWeight.SemiBold); Switch(allDay, { allDay = it }) }
                        if (!allDay) {
                            Hours.weekOrder(country.firstDay).forEach { d ->
                                val v = hours[d]
                                Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                                    Switch(v != null, { on -> if (on) hours[d] = hours.values.firstOrNull() ?: ("09:00" to "18:00") else hours.remove(d) }, Modifier.padding(end = 10.dp))
                                    Text(Hours.DAY_NAMES[d]!!.take(3), Modifier.width(44.dp), fontWeight = FontWeight.SemiBold)
                                    if (v == null) Text("Closed", color = scheme.onSurfaceVariant)
                                    else { TimeField(v.first, country.hour12) { hours[d] = it to v.second }; Text("–", Modifier.padding(horizontal = 6.dp)); TimeField(v.second, country.hour12) { hours[d] = v.first to it } }
                                }
                            }
                            TextButton({ val first = Hours.weekOrder(country.firstDay).firstNotNullOfOrNull { hours[it] } ?: ("09:00" to "18:00"); hours.keys.toList().forEach { hours[it] = first } }) { Text("Copy first day's times to all open days") }
                        }
                        Text("Time zone: ${TimeZone.getDefault().id}", fontSize = 12.sp, color = scheme.onSurfaceVariant)
                    }
                    5 -> {
                        H("Add photos")
                        Text("Listings with photos get many more calls. Add your shop front, work or products (up to $maxPhotos).", color = scheme.onSurfaceVariant)
                        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            OutlinedButton({ picker.camera() }, Modifier.weight(1f), enabled = photos.size + uploading < maxPhotos) { Text("📷  Camera") }
                            OutlinedButton({ picker.gallery() }, Modifier.weight(1f), enabled = photos.size + uploading < maxPhotos) { Text("🖼️  Gallery") }
                        }
                        photos.chunked(3).forEach { r -> Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            r.forEach { u -> Box(Modifier.weight(1f).height(104.dp).clip(MaterialTheme.shapes.medium)) {
                                AsyncImage(Api.photoUrl(u), null, Modifier.fillMaxSize(), contentScale = ContentScale.Crop)
                                IconButton({ photos.remove(u) }, Modifier.align(Alignment.TopEnd).size(30.dp).padding(4.dp).background(scheme.surface, CircleShape)) { Icon(Icons.Outlined.Close, "Remove", Modifier.size(16.dp)) }
                                if (photos.indexOf(u) == 0) Text("Cover", Modifier.align(Alignment.BottomStart).padding(6.dp).background(scheme.primary, MaterialTheme.shapes.small).padding(horizontal = 6.dp, vertical = 2.dp), color = scheme.onPrimary, fontSize = 11.sp)
                            } }
                            repeat(3 - r.size) { Spacer(Modifier.weight(1f)) } } }
                        if (uploading > 0) Row(verticalAlignment = Alignment.CenterVertically) { CircularProgressIndicator(Modifier.size(18.dp), strokeWidth = 2.dp); Text("  Uploading $uploading…") }
                    }
                }
                Spacer(Modifier.height(16.dp))
            }
        }
        error?.let { Text(it, color = scheme.error, fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(horizontal = 20.dp)) }
        Row(Modifier.fillMaxWidth().navigationBarsPadding().padding(20.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            if (step > 0) OutlinedButton({ error = null; step-- }, Modifier.height(52.dp)) { Text("Back") }
            Button({
                if (step < STEPS.lastIndex) { error = check(step); if (error == null) step++ } else submit()
            }, Modifier.weight(1f).height(52.dp), enabled = !busy) {
                if (busy) CircularProgressIndicator(Modifier.size(20.dp), strokeWidth = 2.dp)
                else Text(if (step < STEPS.lastIndex) "Continue" else if (editId != null) "Save changes" else "Publish listing", fontWeight = FontWeight.Bold, fontSize = 16.sp)
            }
        }
    }
    if (showCats) AllCategoriesSheet({ showCats = false }) { category = it; showCats = false }
}

@Composable private fun H(t: String) = Text(t, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, modifier = Modifier.padding(top = 6.dp))

@Composable
private fun Option(icon: String, title: String, sub: String, selected: Boolean, modifier: Modifier, onClick: () -> Unit) {
    val scheme = MaterialTheme.colorScheme
    Column(modifier.clip(MaterialTheme.shapes.large).background(if (selected) scheme.primaryContainer else scheme.surfaceVariant)
        .border(2.dp, if (selected) scheme.primary else scheme.surfaceVariant, MaterialTheme.shapes.large).clickable(onClick = onClick).padding(14.dp)) {
        Text(icon, fontSize = 28.sp); Text(title, fontWeight = FontWeight.Bold); Text(sub, fontSize = 12.5.sp, color = scheme.onSurfaceVariant)
    }
}

@Composable
private fun TimeField(v: String, hour12: Boolean, onPick: (String) -> Unit) {
    var open by remember { mutableStateOf(false) }
    Box {
        Text(Hours.fmt(v, hour12), Modifier.clip(MaterialTheme.shapes.small).background(MaterialTheme.colorScheme.surfaceVariant).clickable { open = true }.padding(horizontal = 12.dp, vertical = 8.dp), fontWeight = FontWeight.SemiBold)
        DropdownMenu(open, { open = false }, Modifier.height(320.dp)) { TIMES.forEach { t -> DropdownMenuItem({ Text(Hours.fmt(t, hour12)) }, { onPick(t); open = false }) } }
    }
}

@Composable
private fun PinStep(lat: Double, lng: Double, worker: Boolean, serviceKm: Double, onMove: (Double, Double) -> Unit, onRange: (Double) -> Unit,
                    address: String, onAddress: (String) -> Unit, city: String, onCity: (String) -> Unit) {
    val handle = remember { MapHandle() }
    val locate = rememberLocate { ok -> if (ok) AppState.location.value?.let { handle.center(it.lat, it.lng, 17.0); onMove(it.lat, it.lng) } }
    var center by remember { mutableStateOf(lat to lng) }
    LaunchedEffect(center) { // fill the address from the pin, if the owner hasn't typed one
        kotlinx.coroutines.delay(700)
        if (center.first == 0.0) return@LaunchedEffect
        onMove(center.first, center.second)
        runCatching { Repo.reverse(center.first, center.second) }.onSuccess { r ->
            if (address.isBlank()) onAddress(r.str("road") ?: r.s("label").substringBefore(","))
            if (city.isBlank()) r.str("city")?.let(onCity)
        }
    }
    Text("Move the map so the pin sits exactly on your ${if (worker) "base or home area" else "shop"}.", fontWeight = FontWeight.SemiBold)
    Box(Modifier.fillMaxWidth().height(320.dp).clip(MaterialTheme.shapes.large)) {
        OsmMap(Modifier.fillMaxSize(), lat.takeIf { it != 0.0 } ?: 30.0, lng.takeIf { it != 0.0 } ?: 70.0, if (lat != 0.0) 17.0 else 5.0,
            radiusKm = if (worker) serviceKm else null, brand = MaterialTheme.colorScheme.primary, handle = handle, onMoved = { la, ln -> center = la to ln })
        Text("📍", fontSize = 40.sp, modifier = Modifier.align(Alignment.Center).padding(bottom = 40.dp))
        SmallFloatingActionButton({ locate() }, Modifier.align(Alignment.BottomEnd).padding(10.dp), containerColor = MaterialTheme.colorScheme.surface) { Icon(Icons.Outlined.MyLocation, "My location") }
    }
    if (worker) {
        Text("How far will you travel? ${AppState.rangeText(serviceKm)}", fontWeight = FontWeight.SemiBold)
        Slider(serviceKm.toFloat(), { onRange(it.toDouble().let { v -> Math.round(v).toDouble() }) }, valueRange = 1f..50f)
    }
    OutlinedTextField(address, onAddress, Modifier.fillMaxWidth(), label = { Text("Street / area / landmark") }, singleLine = true, shape = MaterialTheme.shapes.medium)
    OutlinedTextField(city, onCity, Modifier.fillMaxWidth(), label = { Text("City") }, singleLine = true, shape = MaterialTheme.shapes.medium)
}
