// SPDX-FileCopyrightText: 2026 Cossale <hello@auna.li>
// SPDX-License-Identifier: AGPL-3.0-or-later

package app.kaoscord.patches.discord

import app.reseam.patch.PatchRuntime
import app.reseam.patch.patch

private val LAUNCHER_ICONS = listOf(
    "ic_logo_square",
    "ic_logo_round",
    "ic_logo_square_beta",
    "ic_logo_round_beta",
    "ic_logo_square_canary",
    "ic_logo_round_canary",
)

private const val KAOSCORD_BACKGROUND = "kaoscord_icon_background"
private const val KAOSCORD_FOREGROUND = "kaoscord_icon_foreground"
private const val DISCORD_BACKGROUND = "kaoscord_discord_icon_background"

val kaoscordIcon = patch(KaosCordPatchStrings.kaoscordIcon) {
    description(KaosCordPatchStrings.kaoscordIconDescription)
    compatibleWith(DISCORD)

    execute {
        resources.addColor(KAOSCORD_BACKGROUND, "#FF8B5CF6")
        resources.addColor(KAOSCORD_FOREGROUND, "#FF000000")
        recolorLauncherIcons(KAOSCORD_BACKGROUND, KAOSCORD_FOREGROUND)
    }
}

val discordIcon = patch(KaosCordPatchStrings.discordIcon) {
    description(KaosCordPatchStrings.discordIconDescription)
    compatibleWith(DISCORD)

    execute {
        resources.addColor(DISCORD_BACKGROUND, "#FF5865F2")
        recolorLauncherIcons(DISCORD_BACKGROUND, foreground = null)
    }
}

private fun PatchRuntime.recolorLauncherIcons(background: String, foreground: String?) {
    for (icon in LAUNCHER_ICONS) {
        if (!resources.exists("mipmap", icon)) continue

        val adaptive = resources.paths("mipmap", icon).filter { it.endsWith(".xml") }
        check(adaptive.isNotEmpty()) { "mipmap/$icon has no adaptive icon" }
        adaptive.forEach { path ->
            files.editXml(path) {
                val backgroundLayer = findByTag("background").singleOrNull() ?: error("$path has no background layer")
                backgroundLayer["android:drawable"] = "@color/$background"

                if (foreground == null) return@editXml

                val foregroundLayer = findByTag("foreground").singleOrNull() ?: error("$path has no foreground layer")
                val drawable = foregroundLayer["android:drawable"] ?: error("$path has no foreground drawable")
                foregroundLayer.removeAttribute("android:drawable")
                foregroundLayer.appendChild(
                    createElement("bitmap").apply {
                        this["android:src"] = drawable
                        this["android:tint"] = "@color/$foreground"
                    },
                )
            }
        }
    }
}
