package app.sedara

import android.content.Context

class AndroidSettingsStorage(context: Context) : SettingsStorage {
    private val prefs = context.applicationContext
        .getSharedPreferences("sedara_settings", Context.MODE_PRIVATE)

    override suspend fun read(): String? = prefs.getString("value", null)

    override suspend fun write(value: String) {
        prefs.edit().putString("value", value).apply()
    }
}

class AndroidHistoryStorage(context: Context) : HistoryStorage {
    private val prefs = context.applicationContext
        .getSharedPreferences("sedara_history", Context.MODE_PRIVATE)

    override suspend fun read(): String? = prefs.getString("value", null)

    override suspend fun write(value: String) {
        prefs.edit().putString("value", value).apply()
    }
}
