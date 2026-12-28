package com.arabdev.foxstream.util

object AppStrings {
    fun t(isAr: Boolean, en: String, ar: String): String = if (isAr) ar else en
}
