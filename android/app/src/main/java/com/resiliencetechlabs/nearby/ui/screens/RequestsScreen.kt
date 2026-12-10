package com.resiliencetechlabs.nearby.ui.screens

import android.net.Uri
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.outlined.Add
import androidx.compose.material.icons.outlined.Close
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExtendedFloatingActionButton
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.PrimaryTabRow
import androidx.compose.material3.Tab
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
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
import com.resiliencetechlabs.nearby.data.HelpRequest
import com.resiliencetechlabs.nearby.data.Repo
import com.resiliencetechlabs.nearby.data.jsonOf
import com.resiliencetechlabs.nearby.ui.R
import com.resiliencetechlabs.nearby.ui.components.Actions
import com.resiliencetechlabs.nearby.ui.components.Ads
import com.resiliencetechlabs.nearby.ui.components.findActivity
import com.resiliencetechlabs.nearby.ui.components.AllCategoriesSheet
import com.resiliencetechlabs.nearby.ui.components.Badge
import com.resiliencetechlabs.nearby.ui.components.EmptyState
import com.resiliencetechlabs.nearby.ui.components.LoadingList
import com.resiliencetechlabs.nearby.ui.components.LocationSheet
import com.resiliencetechlabs.nearby.ui.components.Photos
import com.resiliencetechlabs.nearby.ui.components.Stars
import com.resiliencetechlabs.nearby.ui.components.rememberPhotoPicker
import com.resiliencetechlabs.nearby.ui.go
import com.resiliencetechlabs.nearby.ui.theme.Closed
import com.resiliencetechlabs.nearby.ui.theme.Open
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun RequestsScreen(nav: NavHostController, tab0: String) {
    val user by AppState.user.collectAsState()
    if (user == null) { AuthScreen(nav, "Sign in to ask pros for quotes or answer jobs."); return }
    val newParts = if (tab0.startsWith("new")) tab0.split(":", limit = 3) else null
    var composing by remember { mutableStateOf(newParts != null) }
    var tab by remember { mutableIntStateOf(if (tab0 == "jobs") 1 else 0) }
    if (composing) { ComposeRequest(newParts?.getOrNull(1), newParts?.getOrNull(2)?.let { Uri.decode(it) } ?: "", { composing = false; tab = 0 }) { composing = false }; return }

    val scope = rememberCoroutineScope()
    var mine by remember { mutableStateOf<List<HelpRequest>?>(null) }
    var jobs by remember { mutableStateOf<List<HelpRequest>?>(null) }
    var listedCount by remember { mutableIntStateOf(0) }
    var reload by remember { mutableIntStateOf(0) }
    var refreshing by remember { mutableStateOf(false) }
    var replyTo by remember { mutableStateOf<HelpRequest?>(null) }
    LaunchedEffect(tab, reload) {
        if (tab == 0) mine = runCatching { Repo.myRequests() }.getOrElse { AppState.toast(it.message ?: ""); emptyList() }
        else runCatching { Repo.jobs() }.onSuccess { jobs = it.first; listedCount = it.second }.onFailure { AppState.toast(it.message ?: ""); jobs = emptyList() }
        refreshing = false; AppState.refreshCounts()
    }
    Box(Modifier.fillMaxSize()) {
        Column(Modifier.fillMaxSize()) {
            TopAppBar(title = { Text("Jobs & quotes", fontWeight = FontWeight.Bold) }, navigationIcon = { IconButton({ nav.popBackStack() }) { Icon(Icons.AutoMirrored.Outlined.ArrowBack, "Back") } })
            PrimaryTabRow(tab) {
                Tab(tab == 0, { tab = 0 }, text = { Text("My requests") })
                Tab(tab == 1, { tab = 1 }, text = { Text("Jobs near me") })
            }
            PullToRefreshBox(refreshing, { refreshing = true; reload++ }, Modifier.fillMaxSize()) {
                val list = if (tab == 0) mine else jobs
                when {
                    list == null -> Box(Modifier.padding(16.dp)) { LoadingList(3) }
                    list.isEmpty() -> LazyColumn { item {
                        if (tab == 0) EmptyState("📣", "Get quotes from pros", "Describe the job once. Listed pros nearby will reply with a price, and you choose who to call.", "Post a job", { composing = true })
                        else if (listedCount == 0) EmptyState("🧰", "Get jobs from people nearby", "List your service first. Then people's requests for your category show up here.", "List my service", { nav.go(R.add()) })
                        else EmptyState("📭", "No jobs right now", "New requests near your listings will appear here. Pull down to refresh.")
                    } }
                    else -> LazyColumn(contentPadding = PaddingValues(16.dp, 8.dp, 16.dp, 96.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                        items(list, key = { it.id }) { r ->
                            if (tab == 0) MyRequest(r, onClose = { scope.launch { runCatching { Repo.setRequestStatus(r.id, if (r.status == "open") "closed" else "open") }; reload++ } },
                                onDelete = { scope.launch { runCatching { Repo.deleteRequest(r.id) }; reload++ } })
                            else Job(r) { replyTo = r }
                        }
                    }
                }
            }
        }
        if (tab == 0) ExtendedFloatingActionButton(onClick = { composing = true }, modifier = Modifier.align(Alignment.BottomEnd).padding(20.dp), icon = { Icon(Icons.Outlined.Add, null) }, text = { Text("Post a job") })
    }
    replyTo?.let { r -> ReplyDialog(r, { replyTo = null }) { msg, price ->
        scope.launch { runCatching { Repo.reply(r.id, r.businessId ?: "", msg, price) }.onSuccess { AppState.toast("Reply sent ✓"); replyTo = null; reload++ }.onFailure { AppState.toast(it.message ?: "") } } } }
}

@Composable
private fun Card(content: @Composable () -> Unit) = Column(Modifier.fillMaxWidth().clip(MaterialTheme.shapes.large).background(MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.55f)).padding(14.dp)) { content() }

@Composable
private fun Head(r: HelpRequest) {
    val scheme = MaterialTheme.colorScheme
    Row(verticalAlignment = Alignment.CenterVertically) {
        Text(Catalog.icon(r.category), fontSize = 24.sp); Spacer(Modifier.width(10.dp))
        Column(Modifier.weight(1f)) {
            Text(r.title.ifBlank { Catalog.name(r.category, AppState.country.value) }, fontWeight = FontWeight.Bold)
            Text(listOfNotNull(Catalog.name(r.category, AppState.country.value), r.area.ifBlank { null }, r.distance?.let { AppState.distText(it) }, r.createdAt.take(10)).joinToString(" · "), fontSize = 12.5.sp, color = scheme.onSurfaceVariant, maxLines = 1)
        }
        when (r.urgency) { "emergency" -> Badge("🚨 Urgent", Closed.copy(alpha = 0.12f), Closed); "soon" -> Badge("Soon", scheme.tertiaryContainer, scheme.onTertiaryContainer) }
    }
    if (r.details.isNotBlank()) Text(r.details, modifier = Modifier.padding(top = 8.dp))
    if (r.photos.isNotEmpty()) Row(Modifier.padding(top = 8.dp).horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
        r.photos.forEach { AsyncImage(Api.photoUrl(it), null, Modifier.size(84.dp).clip(MaterialTheme.shapes.medium), contentScale = ContentScale.Crop) }
    }
}

@Composable
private fun MyRequest(r: HelpRequest, onClose: () -> Unit, onDelete: () -> Unit) {
    val ctx = LocalContext.current; val scheme = MaterialTheme.colorScheme
    Card {
        Head(r)
        Row(Modifier.padding(top = 8.dp), verticalAlignment = Alignment.CenterVertically) {
            Text(if (r.status == "open") "● Open · ${r.replies.size} ${if (r.replies.size == 1) "reply" else "replies"}" else "Closed", color = if (r.status == "open") Open else scheme.onSurfaceVariant, fontWeight = FontWeight.SemiBold, modifier = Modifier.weight(1f))
            TextButton(onClose) { Text(if (r.status == "open") "Close" else "Reopen") }
            TextButton(onDelete) { Text("Delete", color = scheme.error) }
        }
        if (r.replies.isEmpty() && r.status == "open") Text("Waiting for pros nearby to reply…", fontSize = 13.sp, color = scheme.onSurfaceVariant)
        r.replies.forEach { rep ->
            HorizontalDivider(Modifier.padding(vertical = 8.dp))
            Row(verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(rep.businessName + if (rep.verified) " ✔" else "", fontWeight = FontWeight.Bold)
                        if (rep.isNew) { Spacer(Modifier.width(6.dp)); Badge("New", scheme.primary, scheme.onPrimary) }
                    }
                    Stars(rep.rating, rep.reviews)
                }
                if (rep.price.isNotBlank()) Text(rep.price, fontWeight = FontWeight.Bold, color = scheme.primary, fontSize = 16.sp)
            }
            if (rep.message.isNotBlank()) Text(rep.message, modifier = Modifier.padding(vertical = 6.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                rep.phone?.let { ph -> Button({ Actions.call(ctx, ph) }, Modifier.weight(1f)) { Text("Call") } }
                (rep.whatsapp ?: rep.phone)?.let { wa -> Button({ Actions.whatsapp(ctx, wa, rep.businessName) }, Modifier.weight(1f), colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF25D366), contentColor = Color.White)) { Text("WhatsApp") } }
            }
        }
    }
}

@Composable
private fun Job(r: HelpRequest, onReply: () -> Unit) {
    Card {
        Head(r)
        r.businessName?.let { Text("Matches your listing: $it", fontSize = 12.5.sp, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(top = 6.dp)) }
        Spacer(Modifier.height(8.dp))
        if (r.replied) Text("✓ You replied", color = Open, fontWeight = FontWeight.Bold)
        else Button(onReply, Modifier.fillMaxWidth()) { Text("Reply with a quote", fontWeight = FontWeight.Bold) }
    }
}

@Composable
private fun ReplyDialog(r: HelpRequest, onDismiss: () -> Unit, onSend: (String, String) -> Unit) {
    var msg by remember { mutableStateOf("") }; var price by remember { mutableStateOf("") }
    AlertDialog(onDismiss, title = { Text("Reply to job") }, text = {
        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Text("The customer will see your listing, phone and this message.", fontSize = 13.sp)
            OutlinedTextField(price, { if (it.length <= 40) price = it }, Modifier.fillMaxWidth(), label = { Text("Price (e.g. ${AppState.country.value.symbol} 2,000)") }, singleLine = true)
            OutlinedTextField(msg, { if (it.length <= 400) msg = it }, Modifier.fillMaxWidth(), label = { Text("Message") }, placeholder = { Text("When you can come, what's included…") }, minLines = 3)
        }
    }, confirmButton = { Button({ onSend(msg.trim(), price.trim()) }, enabled = msg.isNotBlank() || price.isNotBlank()) { Text("Send") } }, dismissButton = { TextButton(onDismiss) { Text("Cancel") } })
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun ComposeRequest(cat0: String?, text0: String, onDone: () -> Unit, onCancel: () -> Unit) {
    val ctx = LocalContext.current; val scope = rememberCoroutineScope()
    val country = AppState.country.value
    val loc by AppState.location.collectAsState()
    var cat by remember { mutableStateOf(cat0?.takeIf { Catalog[it] != null }) }
    var title by remember { mutableStateOf(text0) }
    var details by remember { mutableStateOf("") }
    var urgency by remember { mutableStateOf("normal") }
    val photos = remember { mutableStateListOf<String>() }
    var uploading by remember { mutableIntStateOf(0) }
    var busy by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    var showCats by remember { mutableStateOf(false) }
    var showLoc by remember { mutableStateOf(false) }
    val picker = rememberPhotoPicker(multi = true) { uris -> uris.take(4 - photos.size).forEach { u -> uploading++
        scope.launch { runCatching { Api.upload(Photos.compress(ctx, u)) }.onSuccess { photos += it }.onFailure { AppState.toast(it.message ?: "") }; uploading-- } } }
    Column(Modifier.fillMaxSize().imePadding()) {
        TopAppBar(title = { Text("Post a job", fontWeight = FontWeight.Bold) }, navigationIcon = { IconButton(onCancel) { Icon(Icons.Outlined.Close, "Cancel") } })
        Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(horizontal = 20.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Text("Pros nearby who do this work will reply with a price.", color = MaterialTheme.colorScheme.onSurfaceVariant)
            Row(Modifier.fillMaxWidth().clip(MaterialTheme.shapes.medium).background(MaterialTheme.colorScheme.surfaceVariant).clickable { showCats = true }.padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
                Text(cat?.let { "${Catalog.icon(it)}  ${Catalog.name(it, country)}" } ?: "Choose who you need", Modifier.weight(1f), fontWeight = FontWeight.SemiBold); Text("Change ›")
            }
            OutlinedTextField(title, { if (it.length <= 80) title = it }, Modifier.fillMaxWidth(), label = { Text("What do you need?") }, placeholder = { Text("e.g. Fix leaking kitchen tap") }, singleLine = true)
            OutlinedTextField(details, { if (it.length <= 800) details = it }, Modifier.fillMaxWidth(), label = { Text("Details (optional)") }, minLines = 3)
            Text("How soon?", fontWeight = FontWeight.Bold)
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                listOf("normal" to "This week", "soon" to "Today", "emergency" to "🚨 Emergency").forEach { (k, l) -> FilterChip(urgency == k, { urgency = k }, { Text(l) }) }
            }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                OutlinedButton({ picker.camera() }, enabled = photos.size + uploading < 4) { Text("📷 Photo") }
                OutlinedButton({ picker.gallery() }, enabled = photos.size + uploading < 4) { Text("🖼️ Gallery") }
                if (uploading > 0) CircularProgressIndicator(Modifier.size(18.dp), strokeWidth = 2.dp)
            }
            if (photos.isNotEmpty()) Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) { photos.forEach { u -> Box { AsyncImage(Api.photoUrl(u), null, Modifier.size(76.dp).clip(MaterialTheme.shapes.medium), contentScale = ContentScale.Crop)
                IconButton({ photos.remove(u) }, Modifier.align(Alignment.TopEnd).size(26.dp)) { Icon(Icons.Outlined.Close, "Remove", Modifier.size(14.dp)) } } } }
            Row(Modifier.fillMaxWidth().clickable { showLoc = true }.padding(vertical = 8.dp)) { Text("📍 ${loc?.label ?: "Set your location"}", Modifier.weight(1f)); Text("Change", color = MaterialTheme.colorScheme.primary) }
            error?.let { Text(it, color = MaterialTheme.colorScheme.error, fontWeight = FontWeight.SemiBold) }
        }
        Button({
            val l = loc
            error = when { cat == null -> "Choose who you need."; title.trim().length < 3 -> "Say what you need in a few words."; l == null -> "Set your location."; uploading > 0 -> "Wait for photos to upload."; else -> null }
            if (error == null && l != null) { busy = true; scope.launch {
                runCatching { Repo.postRequest(jsonOf("category" to cat, "title" to title.trim(), "details" to details.trim(), "urgency" to urgency, "photos" to photos.toList(),
                    "lat" to l.lat, "lng" to l.lng, "area" to l.label.take(80), "country" to country.cc)) }
                    .onSuccess { n -> AppState.toast(if (n > 0) "Sent to $n pro${if (n == 1) "" else "s"} nearby ✓" else "Posted ✓ We'll show it to pros as they join."); onDone(); Ads.afterAction(ctx.findActivity()) }
                    .onFailure { error = it.message }
                busy = false } }
        }, Modifier.fillMaxWidth().padding(20.dp).height(52.dp), enabled = !busy) {
            if (busy) CircularProgressIndicator(Modifier.size(20.dp), strokeWidth = 2.dp) else Text("Send to pros nearby", fontWeight = FontWeight.Bold, fontSize = 16.sp)
        }
    }
    if (showCats) AllCategoriesSheet({ showCats = false }) { cat = it; showCats = false }
    if (showLoc) LocationSheet { showLoc = false }
}
