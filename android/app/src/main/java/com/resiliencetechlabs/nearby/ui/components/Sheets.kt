package com.resiliencetechlabs.nearby.ui.components

import android.Manifest
import android.content.pm.PackageManager
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.MyLocation
import androidx.compose.material.icons.outlined.Place
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import com.resiliencetechlabs.nearby.data.AppState
import com.resiliencetechlabs.nearby.data.Catalog
import com.resiliencetechlabs.nearby.data.Countries
import com.resiliencetechlabs.nearby.data.GeoResult
import com.resiliencetechlabs.nearby.data.Repo
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/** Returns a function that asks for location permission (if needed) and then finds the user. */
@Composable
fun rememberLocate(onDone: (Boolean) -> Unit = {}): () -> Unit {
    val ctx = LocalContext.current; val scope = rememberCoroutineScope()
    fun go() = scope.launch {
        runCatching { AppState.locateNow() }.onSuccess { onDone(true) }.onFailure { AppState.toast(it.message ?: "Could not find your location."); onDone(false) }
    }
    val launcher = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { r ->
        if (r.values.any { it }) go() else { AppState.toast("Location is off. You can search your area instead."); onDone(false) }
    }
    return {
        val ok = ContextCompat.checkSelfPermission(ctx, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED
        if (ok) go() else launcher.launch(arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION))
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun LocationSheet(onDismiss: () -> Unit) {
    val scope = rememberCoroutineScope()
    var q by remember { mutableStateOf("") }
    var results by remember { mutableStateOf<List<GeoResult>>(emptyList()) }
    var busy by remember { mutableStateOf(false) }
    var locating by remember { mutableStateOf(false) }
    val locate = rememberLocate { locating = false; if (it) onDismiss() }
    LaunchedEffect(q) {
        if (q.trim().length < 3) { results = emptyList(); return@LaunchedEffect }
        delay(450); busy = true
        results = runCatching { Repo.geocode(q.trim(), AppState.location.value) }.getOrElse { AppState.toast(it.message ?: ""); emptyList() }
        busy = false
    }
    ModalBottomSheet(onDismissRequest = onDismiss, sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)) {
        Column(Modifier.padding(horizontal = 20.dp).padding(bottom = 24.dp)) {
            Text("Where are you?", style = MaterialTheme.typography.titleLarge)
            Spacer(Modifier.height(12.dp))
            FilledTonalButton(onClick = { locating = true; locate() }, modifier = Modifier.fillMaxWidth().height(52.dp)) {
                if (locating) CircularProgressIndicator(Modifier.size(18.dp), strokeWidth = 2.dp) else Icon(Icons.Outlined.MyLocation, null)
                Spacer(Modifier.size(8.dp)); Text("Use my current location", fontWeight = FontWeight.Bold)
            }
            Spacer(Modifier.height(12.dp))
            OutlinedTextField(q, { q = it }, Modifier.fillMaxWidth(), placeholder = { Text("Search a city, area or address") }, singleLine = true,
                leadingIcon = { Icon(Icons.Outlined.Search, null) }, trailingIcon = { if (busy) CircularProgressIndicator(Modifier.size(18.dp), strokeWidth = 2.dp) },
                shape = MaterialTheme.shapes.large, keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search))
            LazyColumn(Modifier.heightIn(max = 380.dp)) {
                items(results) { r ->
                    Row(Modifier.fillMaxWidth().clickable { scope.launch { AppState.setLocation(r.lat, r.lng, r.label, r.country); onDismiss() } }.padding(vertical = 12.dp), verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Outlined.Place, null, tint = MaterialTheme.colorScheme.primary); Spacer(Modifier.size(12.dp))
                        Text(r.label, maxLines = 2)
                    }
                    HorizontalDivider()
                }
            }
            if (q.trim().length >= 3 && !busy && results.isEmpty()) Text("No places found. Try another spelling.", color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(top = 12.dp))
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CountrySheet(onDismiss: () -> Unit) {
    val scope = rememberCoroutineScope()
    var q by remember { mutableStateOf("") }
    val all = remember { listOf("") + Countries.codes.sortedBy { Countries.displayName(it) } }
    val list = all.filter { q.isBlank() || Countries.displayName(it).contains(q, true) || it.equals(q, true) }
    ModalBottomSheet(onDismissRequest = onDismiss, sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)) {
        Column(Modifier.padding(horizontal = 20.dp)) {
            Text("Country", style = MaterialTheme.typography.titleLarge)
            Text("Sets local names, currency, phone format and distance units.", color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 13.sp)
            Spacer(Modifier.height(10.dp))
            OutlinedTextField(q, { q = it }, Modifier.fillMaxWidth(), placeholder = { Text("Search countries") }, singleLine = true, leadingIcon = { Icon(Icons.Outlined.Search, null) }, shape = MaterialTheme.shapes.large)
            LazyColumn(Modifier.heightIn(max = 460.dp).padding(bottom = 16.dp)) {
                items(list, key = { it.ifEmpty { "world" } }) { cc ->
                    val sel = AppState.country.value.cc == cc
                    Row(Modifier.fillMaxWidth().clickable { scope.launch { AppState.setCountry(cc, "manual"); onDismiss() } }.padding(vertical = 12.dp), verticalAlignment = Alignment.CenterVertically) {
                        Text(Countries.flag(cc), fontSize = 22.sp); Spacer(Modifier.size(12.dp))
                        Text(Countries.displayName(cc), Modifier.weight(1f), fontWeight = if (sel) FontWeight.Bold else FontWeight.Normal)
                        if (sel) Text("✓", color = MaterialTheme.colorScheme.primary, fontWeight = FontWeight.Bold)
                    }
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AllCategoriesSheet(onDismiss: () -> Unit, onPick: (String) -> Unit) {
    val country = AppState.country.value
    var q by remember { mutableStateOf("") }
    ModalBottomSheet(onDismissRequest = onDismiss, sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)) {
        Column(Modifier.padding(horizontal = 16.dp)) {
            Text("All categories", style = MaterialTheme.typography.titleLarge, modifier = Modifier.padding(horizontal = 4.dp))
            Spacer(Modifier.height(8.dp))
            OutlinedTextField(q, { q = it }, Modifier.fillMaxWidth(), placeholder = { Text("Filter ${Catalog.visible().size} categories") }, singleLine = true,
                leadingIcon = { Icon(Icons.Outlined.Search, null) }, shape = MaterialTheme.shapes.large, keyboardActions = KeyboardActions())
            Spacer(Modifier.height(8.dp))
            val matched = if (q.isBlank()) null else Catalog.match(q, country)
            LazyVerticalGrid(GridCells.Adaptive(96.dp), Modifier.heightIn(max = 560.dp), verticalArrangement = Arrangement.spacedBy(8.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                if (matched != null) {
                    items(matched, key = { it.id }) { c -> CategoryTile(Catalog.icon(c.id), Catalog.name(c.id, country)) { onPick(c.id) } }
                } else for (g in Catalog.groups) {
                    val cats = Catalog.inGroup(g.id); if (cats.isEmpty()) continue
                    item(span = { GridItemSpan(maxLineSpan) }, key = "g-" + g.id) { Text("${g.icon}  ${g.name}", fontWeight = FontWeight.Bold, modifier = Modifier.padding(top = 10.dp, start = 4.dp)) }
                    items(cats, key = { it.id }) { c -> CategoryTile(Catalog.icon(c.id), Catalog.name(c.id, country)) { onPick(c.id) } }
                }
                item(span = { GridItemSpan(maxLineSpan) }) { Spacer(Modifier.height(24.dp)) }
            }
        }
    }
}
