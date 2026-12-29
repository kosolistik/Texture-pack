package com.dendyclassic.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent { DendyClassicApp() }
    }
}

private data class GameEntry(val title: String, val detail: String, val status: String)

@Composable
private fun DendyClassicApp() {
    val games = listOf(
        GameEntry("Моя коллекция", "Добавляй собственные .nes-файлы", "ОТКРЫТЬ"),
        GameEntry("Бесплатные игры", "Подборка игр с разрешённым распространением", "СКОРО"),
        GameEntry("Избранное", "Любимые игры будут под рукой", "СКОРО")
    )
    MaterialTheme(colorScheme = darkColorScheme(
        primary = Color(0xFFFFC857),
        secondary = Color(0xFF72D6C9),
        background = Color(0xFF10131D),
        surface = Color(0xFF202638)
    )) {
        Surface(modifier = Modifier.fillMaxSize(), color = Color(0xFF10131D)) {
            Column(
                modifier = Modifier.fillMaxSize().padding(20.dp),
                verticalArrangement = Arrangement.spacedBy(16.dp)
            ) {
                Text("DENDY CLASSIC", color = Color(0xFFFFC857), fontSize = 26.sp, fontWeight = FontWeight.Black)
                Text("ТВОЯ РЕТРО-КОЛЛЕКЦИЯ", color = Color(0xFFB7C0D8), fontSize = 12.sp, letterSpacing = 2.sp)
                Card(colors = CardDefaults.cardColors(containerColor = Color(0xFF29334B))) {
                    Column(Modifier.padding(18.dp)) {
                        Text("Добро пожаловать!", fontSize = 20.sp, fontWeight = FontWeight.Bold)
                        Spacer(Modifier.height(6.dp))
                        Text("Собирай любимые 8-битные игры в одном месте.", color = Color(0xFFD0D7E8))
                    }
                }
                Text("БИБЛИОТЕКА", color = Color(0xFFFFC857), fontWeight = FontWeight.Bold)
                LazyColumn(verticalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.weight(1f)) {
                    items(games) { game ->
                        Card(colors = CardDefaults.cardColors(containerColor = Color(0xFF202638))) {
                            Row(
                                modifier = Modifier.fillMaxWidth().padding(16.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Column(Modifier.weight(1f)) {
                                    Text(game.title, fontWeight = FontWeight.Bold, fontSize = 17.sp)
                                    Spacer(Modifier.height(4.dp))
                                    Text(game.detail, color = Color(0xFFB7C0D8), fontSize = 12.sp)
                                }
                                Text(game.status, color = Color(0xFFFFC857), fontSize = 10.sp, fontWeight = FontWeight.Bold)
                            }
                        }
                    }
                }
                Card(colors = CardDefaults.cardColors(containerColor = Color(0xFF29334B))) {
                    Column(Modifier.fillMaxWidth().padding(14.dp)) {
                        Text("ОБНОВЛЕНИЕ ПРИЛОЖЕНИЯ", color = Color(0xFFFFC857), fontWeight = FontWeight.Bold)
                        Text("Установлена версия 0.1.0", color = Color(0xFFD0D7E8), fontSize = 12.sp)
                        Spacer(Modifier.height(8.dp))
                        Button(onClick = { /* Update checker will be added in a later milestone. */ }, modifier = Modifier.fillMaxWidth()) {
                            Text("ПРОВЕРИТЬ ОБНОВЛЕНИЯ")
                        }
                        Text("Проверка обновлений появится в следующем этапе.", color = Color(0xFFB7C0D8), fontSize = 11.sp)
                    }
                }
            }
        }
    }
}
