package com.resiliencetechlabs.nearby.ui.screens

import androidx.compose.animation.AnimatedContent
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.resiliencetechlabs.nearby.data.AppState
import com.resiliencetechlabs.nearby.ui.components.LocationSheet
import com.resiliencetechlabs.nearby.ui.components.rememberLocate
import kotlinx.coroutines.launch

private data class Slide(val icon: String, val title: String, val text: String)

@Composable
fun OnboardingScreen() {
    val app = AppState.config.value.appName
    val slides = listOf(
        Slide("📍", "Everything near you", "Electricians, plumbers, clinics, hotels, car washes and ${"190+"} other kinds of places — on one map."),
        Slide("📞", "Call or WhatsApp in one tap", "See who is open now, how far they are and what people say. Then call, message or get directions."),
        Slide("🤖", "Not sure who to call?", "Describe the problem or take a photo. $app tells you what kind of help you need and finds it nearby."),
        Slide("🧰", "Offer your service", "Shop owners and skilled workers can list themselves for free and get jobs from people nearby."),
    )
    var i by remember { mutableIntStateOf(0) }
    var locating by remember { mutableStateOf(false) }
    var showSheet by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()
    fun finish() = scope.launch { AppState.finishOnboarding() }
    val locate = rememberLocate { ok -> locating = false; if (ok) finish() else showSheet = true }
    val scheme = MaterialTheme.colorScheme
    Column(Modifier.fillMaxSize().background(scheme.background).statusBarsPadding().navigationBarsPadding().padding(24.dp)) {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.End) { if (i < slides.lastIndex) TextButton({ i = slides.lastIndex }) { Text("Skip") } else Spacer(Modifier.height(48.dp)) }
        Box(Modifier.weight(1f).fillMaxWidth(), contentAlignment = Alignment.Center) {
            AnimatedContent(i, label = "slide") { k ->
                val s = slides[k]
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Box(Modifier.size(150.dp).clip(CircleShape).background(scheme.primaryContainer), contentAlignment = Alignment.Center) { Text(s.icon, fontSize = 72.sp) }
                    Spacer(Modifier.height(32.dp))
                    Text(s.title, style = MaterialTheme.typography.headlineMedium, textAlign = TextAlign.Center)
                    Spacer(Modifier.height(12.dp))
                    Text(s.text, style = MaterialTheme.typography.bodyLarge, color = scheme.onSurfaceVariant, textAlign = TextAlign.Center)
                }
            }
        }
        Row(Modifier.fillMaxWidth().padding(vertical = 20.dp), horizontalArrangement = Arrangement.Center) {
            slides.indices.forEach { k -> Box(Modifier.padding(3.dp).height(8.dp).width(if (k == i) 24.dp else 8.dp).clip(CircleShape).background(if (k == i) scheme.primary else scheme.outlineVariant)) }
        }
        if (i < slides.lastIndex) {
            Button({ i++ }, Modifier.fillMaxWidth().height(54.dp)) { Text("Next", fontWeight = FontWeight.Bold, fontSize = 16.sp) }
        } else {
            Button({ locating = true; locate() }, Modifier.fillMaxWidth().height(54.dp), enabled = !locating) {
                if (locating) CircularProgressIndicator(Modifier.size(20.dp), strokeWidth = 2.dp, color = scheme.onPrimary) else Text("📍  Use my location", fontWeight = FontWeight.Bold, fontSize = 16.sp)
            }
            TextButton({ showSheet = true }, Modifier.fillMaxWidth()) { Text("Choose my area instead") }
        }
    }
    if (showSheet) LocationSheet { showSheet = false; if (AppState.location.value != null) finish() }
}
