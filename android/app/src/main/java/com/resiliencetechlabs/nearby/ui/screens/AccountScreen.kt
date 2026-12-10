package com.resiliencetechlabs.nearby.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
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
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.navigation.NavHostController
import com.resiliencetechlabs.nearby.BuildConfig
import com.resiliencetechlabs.nearby.data.AppState
import com.resiliencetechlabs.nearby.data.Catalog
import com.resiliencetechlabs.nearby.data.Place
import com.resiliencetechlabs.nearby.data.Repo
import com.resiliencetechlabs.nearby.ui.R
import com.resiliencetechlabs.nearby.ui.components.Actions
import com.resiliencetechlabs.nearby.ui.components.Ads
import com.resiliencetechlabs.nearby.ui.components.findActivity
import com.resiliencetechlabs.nearby.ui.components.Badge
import com.resiliencetechlabs.nearby.ui.components.CountrySheet
import com.resiliencetechlabs.nearby.ui.components.PlaceThumb
import com.resiliencetechlabs.nearby.ui.components.SectionHeader
import com.resiliencetechlabs.nearby.ui.go
import com.resiliencetechlabs.nearby.ui.theme.Closed
import com.resiliencetechlabs.nearby.ui.theme.Open
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AccountScreen(nav: NavHostController) {
    val ctx = LocalContext.current; val scope = rememberCoroutineScope()
    val user by AppState.user.collectAsState()
    val config by AppState.config.collectAsState()
    val country by AppState.country.collectAsState()
    val units by AppState.units.collectAsState()
    val theme by AppState.theme.collectAsState()
    val counts by AppState.counts.collectAsState()
    var listings by remember { mutableStateOf<List<Place>?>(null) }
    var reload by remember { mutableIntStateOf(0) }
    var showCountry by remember { mutableStateOf(false) }
    var editProfile by remember { mutableStateOf(false) }
    var confirmDelete by remember { mutableStateOf(false) }
    var confirmRemove by remember { mutableStateOf<Place?>(null) }
    val scheme = MaterialTheme.colorScheme

    LaunchedEffect(user?.id, reload) {
        if (user == null) { listings = null; return@LaunchedEffect }
        AppState.refreshCounts()
        listings = runCatching { Repo.mine() }.getOrElse { emptyList() }.also { AppState.remember(it) }
    }

    Column(Modifier.fillMaxSize().statusBarsPadding().verticalScroll(rememberScrollState()).padding(horizontal = 20.dp)) {
        Text("Account", style = MaterialTheme.typography.headlineMedium, modifier = Modifier.padding(top = 16.dp, bottom = 12.dp))
        val u = user
        if (u == null) {
            Column(Modifier.fillMaxWidth().clip(MaterialTheme.shapes.large).background(scheme.primaryContainer).padding(20.dp)) {
                Text("👋  Join ${config.appName}", fontWeight = FontWeight.Bold, fontSize = 18.sp, color = scheme.onPrimaryContainer)
                Text("List your business for free, write reviews and get quotes from pros nearby.", color = scheme.onPrimaryContainer, modifier = Modifier.padding(vertical = 8.dp))
                Button({ nav.go(R.auth()) }, Modifier.fillMaxWidth().height(50.dp)) { Text("Sign in or create account", fontWeight = FontWeight.Bold) }
            }
        } else {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.size(58.dp).clip(CircleShape).background(scheme.primary), contentAlignment = Alignment.Center) { Text(u.name.take(1).uppercase(), color = scheme.onPrimary, fontSize = 24.sp, fontWeight = FontWeight.Bold) }
                Spacer(Modifier.width(14.dp))
                Column(Modifier.weight(1f)) { Text(u.name, fontWeight = FontWeight.Bold, fontSize = 18.sp); Text(u.email, color = scheme.onSurfaceVariant, fontSize = 14.sp) }
                TextButton({ editProfile = true }) { Text("Edit") }
            }
            if (AppState.needsVerify()) {
                Spacer(Modifier.height(12.dp))
                Row(Modifier.fillMaxWidth().clip(MaterialTheme.shapes.medium).background(Closed.copy(alpha = 0.1f)).clickable { nav.go(R.auth()) }.padding(14.dp)) {
                    Text("📧  Verify your email to list a business and post jobs. Tap to enter the code.", color = Closed, fontWeight = FontWeight.SemiBold)
                }
            }
            if (config.feature("requests")) {
                SectionHeader("Jobs & quotes")
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    Tile("📣", "My requests", if (counts.first > 0) "${counts.first} new replies" else "Ask pros for quotes", Modifier.weight(1f)) { nav.go(R.requests("mine")) }
                    Tile("🧰", "Jobs near me", if (counts.second > 0) "${counts.second} new jobs" else "For listed pros", Modifier.weight(1f)) { nav.go(R.requests("jobs")) }
                }
            }
            SectionHeader("My listings", "+ Add") { nav.go(R.add()) }
            val ls = listings
            when {
                ls == null -> Text("Loading…", color = scheme.onSurfaceVariant)
                ls.isEmpty() -> OutlinedButton({ nav.go(R.add()) }, Modifier.fillMaxWidth().height(52.dp)) { Text("🏪  List your business or service — free") }
                else -> ls.forEach { p -> MyListing(p, onOpen = { nav.go(R.place(p.id)) }, onEdit = { nav.go(R.add(p.id)) }, onRemove = { confirmRemove = p },
                    onPause = { scope.launch { runCatching { Repo.setStatus(p.id, if (p.status == "paused") "active" else "paused") }.onFailure { AppState.toast(it.message ?: "") }; reload++ } },
                    onAvailable = { h -> scope.launch { runCatching { Repo.setAvailable(p.id, h) }.onSuccess { AppState.toast(if (h > 0) "You're shown as available for $h hours" else "Available now turned off") }.onFailure { AppState.toast(it.message ?: "") }; reload++ } }) }
            }
        }

        SectionHeader("Settings")
        SettingRow("Country", "${country.flag} ${country.name.ifBlank { "Worldwide" }}") { showCountry = true }
        Text("Distance", fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(top = 12.dp, bottom = 6.dp))
        Choice(listOf("auto" to "Auto", "km" to "Kilometres", "mi" to "Miles"), units) { scope.launch { AppState.setUnits(it) } }
        Text("Appearance", fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(top = 14.dp, bottom = 6.dp))
        Choice(listOf("auto" to "System", "light" to "Light", "dark" to "Dark"), theme) { scope.launch { AppState.setTheme(it) } }

        val adPrivacy by Ads.privacyOptionsRequired.collectAsState()
        if (adPrivacy) SettingRow("Ad privacy choices", "") { ctx.findActivity()?.let { Ads.showPrivacyOptions(it) } }

        SectionHeader("About")
        listOf("about" to "About ${config.appName}", "privacy" to "Privacy policy", "terms" to "Terms of use").forEach { (k, t) -> SettingRow(t, "") { nav.go(R.page(k)) } }
        SettingRow("Contact us", config.contactEmail) { Actions.email(ctx, config.contactEmail) }
        SettingRow("Open the website", BuildConfig.WEB_URL.removePrefix("https://")) { Actions.open(ctx, BuildConfig.WEB_URL) }

        if (u != null) {
            Spacer(Modifier.height(18.dp))
            OutlinedButton({ scope.launch { AppState.signOut(); AppState.toast("Signed out") } }, Modifier.fillMaxWidth().height(50.dp)) { Text("Sign out") }
            TextButton({ confirmDelete = true }, Modifier.fillMaxWidth()) { Text("Delete my account", color = scheme.error) }
        }
        Text("${config.appName} ${BuildConfig.VERSION_NAME} · Resilience Technologies Labs", fontSize = 12.sp, color = scheme.onSurfaceVariant, modifier = Modifier.fillMaxWidth().padding(vertical = 24.dp), textAlign = androidx.compose.ui.text.style.TextAlign.Center)
    }

    if (showCountry) CountrySheet { showCountry = false }
    if (editProfile) user?.let { u -> ProfileDialog(u.name, u.phone ?: "", { editProfile = false }) { n, ph ->
        scope.launch { runCatching { Repo.updateProfile(n, ph) }.onSuccess { editProfile = false; AppState.toast("Saved") }.onFailure { AppState.toast(it.message ?: "") } } } }
    if (confirmDelete) AlertDialog({ confirmDelete = false }, title = { Text("Delete account?") }, text = { Text("This removes your account, your listings, reviews and requests. It can't be undone.") },
        confirmButton = { TextButton({ scope.launch { runCatching { Repo.deleteAccount() }.onSuccess { AppState.toast("Account deleted") }.onFailure { AppState.toast(it.message ?: "") }; confirmDelete = false } }) { Text("Delete", color = scheme.error) } },
        dismissButton = { TextButton({ confirmDelete = false }) { Text("Cancel") } })
    confirmRemove?.let { p -> AlertDialog({ confirmRemove = null }, title = { Text("Remove ${p.name}?") }, text = { Text("The listing and its reviews will be deleted.") },
        confirmButton = { TextButton({ scope.launch { runCatching { Repo.deleteListing(p.id) }.onFailure { AppState.toast(it.message ?: "") }; confirmRemove = null; reload++ } }) { Text("Remove", color = scheme.error) } },
        dismissButton = { TextButton({ confirmRemove = null }) { Text("Cancel") } }) }
}

@Composable
private fun MyListing(p: Place, onOpen: () -> Unit, onEdit: () -> Unit, onRemove: () -> Unit, onPause: () -> Unit, onAvailable: (Int) -> Unit) {
    val scheme = MaterialTheme.colorScheme
    var menu by remember { mutableStateOf(false) }
    Column(Modifier.fillMaxWidth().padding(bottom = 12.dp).clip(MaterialTheme.shapes.large).background(scheme.surfaceVariant.copy(alpha = 0.6f)).clickable(onClick = onOpen).padding(12.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            PlaceThumb(p, 56.dp); Spacer(Modifier.width(12.dp))
            Column(Modifier.weight(1f)) {
                Text(p.name, fontWeight = FontWeight.Bold, maxLines = 1)
                Text(Catalog.name(p.category, AppState.country.value) + (p.views?.let { " · $it views" } ?: ""), fontSize = 13.sp, color = scheme.onSurfaceVariant)
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.padding(top = 4.dp)) {
                    when (p.status) {
                        "active" -> Badge("Live", Open.copy(alpha = 0.14f), Open)
                        "pending" -> Badge("Waiting for approval", scheme.tertiaryContainer, scheme.onTertiaryContainer)
                        "paused" -> Badge("Paused", scheme.surface, scheme.onSurfaceVariant)
                        else -> Badge(p.status.replaceFirstChar { it.uppercase() }, Closed.copy(alpha = 0.12f), Closed)
                    }
                    if (p.verified) Badge("✔ Verified", scheme.primaryContainer, scheme.onPrimaryContainer)
                }
            }
            Box {
                TextButton({ menu = true }) { Text("•••", fontWeight = FontWeight.Black) }
                DropdownMenu(menu, { menu = false }) {
                    DropdownMenuItem({ Text("Edit") }, { menu = false; onEdit() })
                    if (p.status == "active" || p.status == "paused") DropdownMenuItem({ Text(if (p.status == "paused") "Show again" else "Pause (hide)") }, { menu = false; onPause() })
                    DropdownMenuItem({ Text("Remove", color = scheme.error) }, { menu = false; onRemove() })
                }
            }
        }
        if (p.status == "active" && AppState.config.value.feature("availableNow")) {
            HorizontalDivider(Modifier.padding(vertical = 10.dp))
            Row(verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) { Text("Available now", fontWeight = FontWeight.SemiBold); Text("Show a green badge and appear first for 4 hours", fontSize = 12.sp, color = scheme.onSurfaceVariant) }
                Switch(p.available, { onAvailable(if (it) 4 else 0) })
            }
        }
    }
}

@Composable
private fun Tile(icon: String, title: String, sub: String, modifier: Modifier, onClick: () -> Unit) {
    Column(modifier.clip(MaterialTheme.shapes.large).background(MaterialTheme.colorScheme.surfaceVariant).clickable(onClick = onClick).padding(14.dp)) {
        Text(icon, fontSize = 26.sp); Spacer(Modifier.height(6.dp)); Text(title, fontWeight = FontWeight.Bold); Text(sub, fontSize = 12.5.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

@Composable
private fun SettingRow(title: String, value: String, onClick: () -> Unit) {
    Row(Modifier.fillMaxWidth().clickable(onClick = onClick).padding(vertical = 14.dp), verticalAlignment = Alignment.CenterVertically) {
        Text(title, Modifier.weight(1f)); Text(value, color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 14.sp, maxLines = 1); Text("  ›", color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
    HorizontalDivider()
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun Choice(options: List<Pair<String, String>>, selected: String, onPick: (String) -> Unit) {
    SingleChoiceSegmentedButtonRow(Modifier.fillMaxWidth()) {
        options.forEachIndexed { i, (k, label) -> SegmentedButton(selected == k, { onPick(k) }, SegmentedButtonDefaults.itemShape(i, options.size)) { Text(label, maxLines = 1) } }
    }
}

@Composable
private fun ProfileDialog(name0: String, phone0: String, onDismiss: () -> Unit, onSave: (String, String) -> Unit) {
    var name by remember { mutableStateOf(name0) }; var phone by remember { mutableStateOf(phone0) }
    AlertDialog(onDismiss, title = { Text("Edit profile") }, text = {
        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            OutlinedTextField(name, { name = it }, label = { Text("Name") }, singleLine = true)
            OutlinedTextField(phone, { phone = it }, label = { Text("Phone") }, singleLine = true)
        }
    }, confirmButton = { Button({ onSave(name.trim(), phone.trim()) }, enabled = name.trim().length >= 2) { Text("Save") } }, dismissButton = { TextButton(onDismiss) { Text("Cancel") } })
}
