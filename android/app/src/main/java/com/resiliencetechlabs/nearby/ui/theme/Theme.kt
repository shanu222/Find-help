package com.resiliencetechlabs.nearby.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.ColorScheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

val Open = Color(0xFF12A150)
val Closed = Color(0xFFD93A3A)
val Gold = Color(0xFFF5A623)
val Verified = Color(0xFF1A73E8)

private fun mix(a: Color, b: Color, f: Float) = lerp(a, b, f)

fun brandScheme(brand: Color, dark: Boolean): ColorScheme {
    return if (!dark) lightColorScheme(
        primary = brand, onPrimary = Color.White,
        primaryContainer = mix(brand, Color.White, 0.86f), onPrimaryContainer = mix(brand, Color.Black, 0.45f),
        secondary = mix(brand, Color(0xFF6A5CFF), 0.55f), onSecondary = Color.White,
        secondaryContainer = mix(brand, Color.White, 0.92f), onSecondaryContainer = mix(brand, Color.Black, 0.5f),
        tertiary = Color(0xFF6A5CFF),
        background = Color(0xFFF5F8F7), onBackground = Color(0xFF10201B),
        surface = Color.White, onSurface = Color(0xFF10201B),
        surfaceVariant = Color(0xFFEEF3F1), onSurfaceVariant = Color(0xFF5E6E68),
        surfaceContainer = Color(0xFFF3F6F5), surfaceContainerHigh = Color(0xFFEDF2F0), surfaceContainerLow = Color.White,
        outline = Color(0xFFD5DEDA), outlineVariant = Color(0xFFE6ECEA),
        error = Closed,
    ) else darkColorScheme(
        primary = mix(brand, Color.White, 0.25f), onPrimary = Color(0xFF00110B),
        primaryContainer = mix(brand, Color(0xFF17201D), 0.7f), onPrimaryContainer = mix(brand, Color.White, 0.6f),
        secondary = mix(brand, Color(0xFF9A90FF), 0.5f), onSecondary = Color.Black,
        secondaryContainer = mix(brand, Color(0xFF17201D), 0.8f), onSecondaryContainer = mix(brand, Color.White, 0.7f),
        tertiary = Color(0xFF9A90FF),
        background = Color(0xFF0E1513), onBackground = Color(0xFFE9F0ED),
        surface = Color(0xFF17201D), onSurface = Color(0xFFE9F0ED),
        surfaceVariant = Color(0xFF1F2A26), onSurfaceVariant = Color(0xFFA6B6B0),
        surfaceContainer = Color(0xFF1A2420), surfaceContainerHigh = Color(0xFF212C28), surfaceContainerLow = Color(0xFF141C19),
        outline = Color(0xFF33413C), outlineVariant = Color(0xFF26332F),
        error = Color(0xFFFF8A80),
    )
}

private val base = Typography()
val AppTypography = Typography(
    displaySmall = base.displaySmall.copy(fontWeight = FontWeight.ExtraBold, letterSpacing = (-0.5).sp),
    headlineLarge = base.headlineLarge.copy(fontWeight = FontWeight.ExtraBold, letterSpacing = (-0.5).sp),
    headlineMedium = base.headlineMedium.copy(fontWeight = FontWeight.ExtraBold, letterSpacing = (-0.3).sp),
    headlineSmall = base.headlineSmall.copy(fontWeight = FontWeight.Bold),
    titleLarge = base.titleLarge.copy(fontWeight = FontWeight.Bold),
    titleMedium = base.titleMedium.copy(fontWeight = FontWeight.Bold),
    titleSmall = base.titleSmall.copy(fontWeight = FontWeight.SemiBold),
    labelLarge = base.labelLarge.copy(fontWeight = FontWeight.SemiBold),
    bodyLarge = base.bodyLarge.copy(lineHeight = 24.sp),
    bodyMedium = TextStyle(fontSize = 14.5.sp, lineHeight = 21.sp),
)
val AppShapes = Shapes(
    extraSmall = RoundedCornerShape(8.dp), small = RoundedCornerShape(12.dp), medium = RoundedCornerShape(16.dp),
    large = RoundedCornerShape(22.dp), extraLarge = RoundedCornerShape(28.dp),
)

@Composable
fun NearbyTheme(brand: Long, theme: String, content: @Composable () -> Unit) {
    val dark = when (theme) { "dark" -> true; "light" -> false; else -> isSystemInDarkTheme() }
    val scheme = remember(brand, dark) { brandScheme(Color(brand), dark) }
    MaterialTheme(colorScheme = scheme, typography = AppTypography, shapes = AppShapes, content = content)
}
