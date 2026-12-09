package com.resiliencetechlabs.nearby.data

import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import java.util.Calendar
import java.util.TimeZone

data class OpenStatus(val open: Boolean?, val label: String)

object Hours {
    val DAYS = listOf("mon", "tue", "wed", "thu", "fri", "sat", "sun")
    val DAY_NAMES = mapOf("mon" to "Monday", "tue" to "Tuesday", "wed" to "Wednesday", "thu" to "Thursday", "fri" to "Friday", "sat" to "Saturday", "sun" to "Sunday")

    /** "09:30" -> "9:30 am" or "09:30". */
    fun fmt(t: String, hour12: Boolean): String {
        val (h, m) = t.split(":").let { (it.getOrNull(0)?.toIntOrNull() ?: 0) to (it.getOrNull(1)?.toIntOrNull() ?: 0) }
        if (!hour12) return "%02d:%02d".format(h % 24, m)
        val ap = if (h in 12..23) "pm" else "am"; val hh = if (h % 12 == 0) 12 else h % 12
        return if (m == 0) "$hh $ap" else "$hh:%02d $ap".format(m)
    }

    private fun toM(t: String) = t.split(":").let { (it.getOrNull(0)?.toIntOrNull() ?: 0) * 60 + (it.getOrNull(1)?.toIntOrNull() ?: 0) }
    fun slots(hours: JsonObject?, day: String): List<Pair<String, String>> = (hours?.get(day) as? JsonArray)?.mapNotNull { s ->
        (s as? JsonArray)?.let { a -> ((a.getOrNull(0) as? JsonPrimitive)?.content ?: return@mapNotNull null) to ((a.getOrNull(1) as? JsonPrimitive)?.content ?: return@mapNotNull null) }
    } ?: emptyList()

    private fun nowIn(tz: String?): Pair<String, Int> {
        val zone = tz?.let { TimeZone.getTimeZone(it).takeIf { z -> z.id == it } } ?: TimeZone.getDefault()
        val c = Calendar.getInstance(zone)
        val idx = (c.get(Calendar.DAY_OF_WEEK) + 5) % 7 // Monday = 0
        return DAYS[idx] to (c.get(Calendar.HOUR_OF_DAY) * 60 + c.get(Calendar.MINUTE))
    }
    fun today(tz: String?) = nowIn(tz).first

    /** Open now, and when it opens or closes, in the business's own time zone. */
    fun status(hours: JsonObject?, tz: String?, hour12: Boolean): OpenStatus {
        if (hours == null) return OpenStatus(null, "Hours not listed")
        if ((hours["always"] as? JsonPrimitive)?.content == "true") return OpenStatus(true, "Open 24 hours")
        val (day, mins) = nowIn(tz)
        val today = slots(hours, day)
        for ((o, c) in today) {
            val om = toM(o); var cm = toM(c); if (cm <= om) cm += 1440
            if (mins in om until cm) return OpenStatus(true, "Open · closes ${fmt(c, hour12)}")
        }
        val yday = DAYS[(DAYS.indexOf(day) + 6) % 7]
        for ((o, c) in slots(hours, yday)) { if (toM(c) <= toM(o) && mins < toM(c)) return OpenStatus(true, "Open · closes ${fmt(c, hour12)}") }
        val next = today.map { toM(it.first) }.filter { it > mins }.minOrNull()
        if (next != null) return OpenStatus(false, "Closed · opens ${fmt("%d:%02d".format(next / 60, next % 60), hour12)}")
        return OpenStatus(false, if (today.isEmpty()) "Closed today" else "Closed for today")
    }

    /** Day order for the country: Calendar.SUNDAY=1 ... SATURDAY=7. */
    fun weekOrder(firstDay: Int): List<String> {
        val start = when (firstDay) { Calendar.SUNDAY -> 6; Calendar.SATURDAY -> 5; else -> 0 }
        return DAYS.drop(start) + DAYS.take(start)
    }
}
