package com.resiliencetechlabs.nearby.data

import com.google.i18n.phonenumbers.PhoneNumberUtil

/** Phone numbers for every country, stored as +<country code><number>. */
object Phone {
    private val util by lazy { PhoneNumberUtil.getInstance() }

    fun normalize(raw: String, country: String): String? {
        var s = raw.trim(); if (s.isEmpty()) return null
        if (s.startsWith("00")) s = "+" + s.drop(2)
        return runCatching {
            val n = util.parse(s, country.uppercase().ifEmpty { "ZZ" })
            if (util.isPossibleNumber(n)) util.format(n, PhoneNumberUtil.PhoneNumberFormat.E164) else null
        }.getOrNull() ?: s.replace(Regex("[\\s().-]"), "").takeIf { Regex("^\\+[1-9]\\d{7,14}$").matches(it) }
    }

    fun format(e164: String?): String = if (e164.isNullOrBlank()) "" else runCatching {
        util.format(util.parse(e164, "ZZ"), PhoneNumberUtil.PhoneNumberFormat.INTERNATIONAL)
    }.getOrDefault(e164)

    fun example(country: String): String = runCatching {
        val n = util.getExampleNumberForType(country.uppercase(), PhoneNumberUtil.PhoneNumberType.MOBILE)
        util.format(n, PhoneNumberUtil.PhoneNumberFormat.NATIONAL)
    }.getOrNull() ?: "+1 555 123 4567"

    fun digits(e164: String) = e164.filter { it.isDigit() }
}
