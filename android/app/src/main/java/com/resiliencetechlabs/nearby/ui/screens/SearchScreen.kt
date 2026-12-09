package com.resiliencetechlabs.nearby.ui.screens

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.outlined.Close
import androidx.compose.material.icons.outlined.History
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.navigation.NavHostController
import com.resiliencetechlabs.nearby.data.AppState
import com.resiliencetechlabs.nearby.data.Catalog
import com.resiliencetechlabs.nearby.ui.R

@Composable
fun SearchScreen(nav: NavHostController) {
    var q by remember { mutableStateOf("") }
    val country by AppState.country.collectAsState()
    val recent by AppState.recent.collectAsState()
    val focus = remember { FocusRequester() }
    LaunchedEffect(Unit) { focus.requestFocus() }
    val matches = remember(q, country) { Catalog.match(q, country).take(12) }
    fun go(route: String) { nav.navigate(route) { popUpTo(R.SEARCH) { inclusive = true } } }
    fun submit(text: String) {
        val t = text.trim(); if (t.isEmpty()) return
        AppState.addRecent(t)
        val best = Catalog.match(t, country).firstOrNull()
        go(if (best != null && Catalog.name(best.id, country).equals(t, true)) R.results(best.id) else R.query(t))
    }
    Column(Modifier.fillMaxSize().statusBarsPadding()) {
        Row(Modifier.padding(8.dp), verticalAlignment = Alignment.CenterVertically) {
            IconButton({ nav.popBackStack() }) { Icon(Icons.AutoMirrored.Outlined.ArrowBack, "Back") }
            OutlinedTextField(q, { q = it }, Modifier.weight(1f).focusRequester(focus), placeholder = { Text("What do you need?") }, singleLine = true,
                leadingIcon = { Icon(Icons.Outlined.Search, null) },
                trailingIcon = { if (q.isNotEmpty()) IconButton({ q = "" }) { Icon(Icons.Outlined.Close, "Clear") } },
                shape = MaterialTheme.shapes.large, keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search), keyboardActions = KeyboardActions(onSearch = { submit(q) }))
        }
        LazyColumn(Modifier.fillMaxWidth()) {
            if (q.isBlank()) {
                if (recent.isNotEmpty()) item { Text("Recent", fontWeight = FontWeight.Bold, modifier = Modifier.padding(horizontal = 20.dp, vertical = 8.dp)) }
                items(recent) { r -> Line(null, r, Icons.Outlined.History) { submit(r) } }
                item { Text("Try", fontWeight = FontWeight.Bold, modifier = Modifier.padding(horizontal = 20.dp, vertical = 8.dp)) }
                items(listOf("AC not cooling", "pharmacy open now", "car wash", "electrician", "hotel")) { s -> Line(null, s, Icons.Outlined.Search) { q = s; submit(s) } }
            } else {
                items(matches, key = { it.id }) { c -> Line(Catalog.icon(c.id), Catalog.name(c.id, country), null) { AppState.addRecent(Catalog.name(c.id, country)); go(R.results(c.id)) } }
                item { Line(null, "Search “${q.trim()}” by name", Icons.Outlined.Search) { AppState.addRecent(q); go(R.query(q.trim())) } }
                if (AppState.config.value.aiSearch) item { Line("🤖", "Ask AI: “${q.trim()}”", null) { go(R.HELP + "?q=" + android.net.Uri.encode(q.trim())) } }
            }
        }
    }
}

@Composable
private fun Line(emoji: String?, text: String, icon: androidx.compose.ui.graphics.vector.ImageVector?, onClick: () -> Unit) {
    Row(Modifier.fillMaxWidth().clickable(onClick = onClick).padding(horizontal = 20.dp, vertical = 14.dp), verticalAlignment = Alignment.CenterVertically) {
        if (emoji != null) Text(emoji, fontSize = 22.sp) else if (icon != null) Icon(icon, null, tint = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.size(22.dp))
        Spacer(Modifier.width(14.dp)); Text(text, fontSize = 16.sp, maxLines = 1)
    }
    HorizontalDivider(Modifier.padding(start = 56.dp))
}
