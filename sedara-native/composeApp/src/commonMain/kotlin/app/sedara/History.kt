package app.sedara

import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.serialization.decodeFromString
import kotlinx.serialization.encodeToString

class HistoryRepository(private val storage: HistoryStorage) {
    private val _records = MutableStateFlow<List<DownloadRecord>>(emptyList())
    val records: StateFlow<List<DownloadRecord>> = _records.asStateFlow()

    suspend fun load() {
        val raw = storage.read() ?: return
        val loaded = runCatching {
            SedaraJson.decodeFromString<List<DownloadRecord>>(raw)
        }.getOrNull() ?: return
        _records.value = loaded.sortedByDescending { it.createdAt }
    }

    suspend fun add(record: DownloadRecord) {
        val next = (_records.value + record)
            .distinctBy { it.id }
            .sortedByDescending { it.createdAt }
        _records.value = next
        persist()
    }

    suspend fun update(record: DownloadRecord) {
        val next = _records.value.map { if (it.id == record.id) record else it }
            .sortedByDescending { it.createdAt }
        _records.value = next
        persist()
    }

    suspend fun remove(id: String) {
        _records.value = _records.value.filterNot { it.id == id }
        persist()
    }

    suspend fun clear() {
        _records.value = emptyList()
        persist()
    }

    private suspend fun persist() {
        storage.write(SedaraJson.encodeToString(_records.value))
    }
}
