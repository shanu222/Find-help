package com.resiliencetechlabs.nearby.ui.screens

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.speech.RecognizerIntent
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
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
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.outlined.Close
import androidx.compose.material.icons.outlined.Mic
import androidx.compose.material.icons.outlined.PhotoCamera
import androidx.compose.material.icons.outlined.Image
import androidx.compose.material3.AssistChip
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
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
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.navigation.NavHostController
import coil.compose.AsyncImage
import com.resiliencetechlabs.nearby.data.AiAnswer
import com.resiliencetechlabs.nearby.data.AppState
import com.resiliencetechlabs.nearby.data.Catalog
import com.resiliencetechlabs.nearby.data.Place
import com.resiliencetechlabs.nearby.data.Repo
import com.resiliencetechlabs.nearby.ui.R
import com.resiliencetechlabs.nearby.ui.components.PlaceCard
import com.resiliencetechlabs.nearby.ui.components.Photos
import com.resiliencetechlabs.nearby.ui.components.rememberPhotoPicker
import com.resiliencetechlabs.nearby.ui.go
import com.resiliencetechlabs.nearby.ui.theme.Closed
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun HelpScreen(nav: NavHostController, q0: String?) {
    val ctx = LocalContext.current; val scope = rememberCoroutineScope()
    val config = AppState.config.value
    val country = AppState.country.value
    var text by remember { mutableStateOf(q0 ?: "") }
    var photo by remember { mutableStateOf<Uri?>(null) }
    var busy by remember { mutableStateOf(false) }
    var answer by remember { mutableStateOf<AiAnswer?>(null) }
    var places by remember { mutableStateOf<List<Place>?>(null) }
    var error by remember { mutableStateOf<String?>(null) }
    val photosOn = config.aiPhotos && config.feature("aiPhotos")
    val picker = rememberPhotoPicker { photo = it.firstOrNull() }
    val voice = rememberLauncherForActivityResult(ActivityResultContracts.StartActivityForResult()) { r ->
        if (r.resultCode == Activity.RESULT_OK) r.data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)?.firstOrNull()?.let { text = if (text.isBlank()) it else "$text $it" }
    }
    fun ask() {
        if (busy || (text.isBlank() && photo == null)) return
        busy = true; error = null; answer = null; places = null
        scope.launch {
            runCatching {
                val bytes = photo?.let { Photos.compress(ctx, it, 1024, 75) }
                val a = Repo.askAi(text.trim(), bytes); answer = a
                val l = AppState.location.value
                if (l != null && a.categories.isNotEmpty()) places = Repo.nearby(l.lat, l.lng, cat = a.categories.first(), radiusKm = 10.0)
                    .filter { p -> (!a.comesToYou || p.isWorker || !p.own) }.take(8)
                else places = emptyList()
            }.onFailure { error = it.message ?: "The assistant is busy. Try again." }
            busy = false
        }
    }
    val scheme = MaterialTheme.colorScheme
    Column(Modifier.fillMaxSize().imePadding()) {
        TopAppBar(title = { Text("Get help", fontWeight = FontWeight.Bold) }, navigationIcon = { IconButton({ nav.popBackStack() }) { Icon(Icons.AutoMirrored.Outlined.ArrowBack, "Back") } })
        Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 20.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Text("Tell us what's wrong. We'll find the right person nearby.", color = scheme.onSurfaceVariant)
            OutlinedTextField(text, { if (it.length <= 500) text = it }, Modifier.fillMaxWidth(), minLines = 3, shape = MaterialTheme.shapes.large,
                placeholder = { Text("e.g. Water leaking under the kitchen sink, my AC is not cooling, need a doctor for fever…") })
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                OutlinedButton({
                    runCatching { voice.launch(Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM).putExtra(RecognizerIntent.EXTRA_PROMPT, "Describe the problem")) }
                        .onFailure { AppState.toast("Voice typing isn't available on this phone.") }
                }) { Icon(Icons.Outlined.Mic, null, Modifier.size(18.dp)); Spacer(Modifier.width(6.dp)); Text("Speak") }
                if (photosOn) {
                    OutlinedButton({ picker.camera() }) { Icon(Icons.Outlined.PhotoCamera, null, Modifier.size(18.dp)); Spacer(Modifier.width(6.dp)); Text("Photo") }
                    IconButton({ picker.gallery() }) { Icon(Icons.Outlined.Image, "Choose photo") }
                }
            }
            photo?.let { u ->
                Box(Modifier.size(120.dp).clip(MaterialTheme.shapes.medium)) {
                    AsyncImage(u, null, Modifier.fillMaxSize(), contentScale = ContentScale.Crop)
                    IconButton({ photo = null }, Modifier.align(Alignment.TopEnd).size(30.dp).background(scheme.surface, MaterialTheme.shapes.small)) { Icon(Icons.Outlined.Close, "Remove", Modifier.size(16.dp)) }
                }
            }
            Button(::ask, Modifier.fillMaxWidth().height(52.dp), enabled = !busy && (text.isNotBlank() || photo != null)) {
                if (busy) { CircularProgressIndicator(Modifier.size(20.dp), strokeWidth = 2.dp); Text("  Thinking…") } else Text("🔎  Find help", fontWeight = FontWeight.Bold, fontSize = 16.sp)
            }
            error?.let { Text(it, color = scheme.error, fontWeight = FontWeight.SemiBold) }
            answer?.let { a ->
                if (a.urgency == "emergency") Text("🚨 This sounds urgent. If anyone is in danger, call your local emergency number now.", color = Closed, fontWeight = FontWeight.Bold,
                    modifier = Modifier.fillMaxWidth().clip(MaterialTheme.shapes.medium).background(Closed.copy(alpha = 0.1f)).padding(14.dp))
                Column(Modifier.fillMaxWidth().clip(MaterialTheme.shapes.large).background(scheme.primaryContainer).padding(16.dp)) {
                    if (a.problem.isNotBlank()) Text(a.problem, fontWeight = FontWeight.Bold, color = scheme.onPrimaryContainer)
                    if (a.reply.isNotBlank()) Text(a.reply, color = scheme.onPrimaryContainer, modifier = Modifier.padding(top = 6.dp))
                    if (a.photoSkipped) Text("(The photo couldn't be read, so we used your words.)", fontSize = 12.sp, color = scheme.onPrimaryContainer)
                    a.tips.forEach { Text("• $it", color = scheme.onPrimaryContainer, modifier = Modifier.padding(top = 4.dp)) }
                }
                if (a.categories.isNotEmpty()) {
                    Text("You need", fontWeight = FontWeight.Bold)
                    Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        a.categories.filter { Catalog[it] != null }.forEach { c -> AssistChip({ nav.go(R.results(c, open = a.openNow, worker = a.comesToYou)) }, { Text("${Catalog.icon(c)} ${Catalog.name(c, country)}") }) }
                    }
                }
                when {
                    places == null -> Text("Looking nearby…", color = scheme.onSurfaceVariant)
                    places!!.isEmpty() -> Text("No one listed close by yet.", color = scheme.onSurfaceVariant)
                    else -> places!!.forEach { p -> PlaceCard(p) { nav.go(R.place(p.id)) } }
                }
                if (config.feature("requests") && a.categories.isNotEmpty()) {
                    OutlinedButton({ nav.go(R.requests("new:" + a.categories.first() + ":" + Uri.encode(text.take(80)))) }, Modifier.fillMaxWidth().height(50.dp)) { Text("📣  Ask pros nearby for quotes") }
                }
            }
            Spacer(Modifier.height(30.dp))
        }
    }
}
