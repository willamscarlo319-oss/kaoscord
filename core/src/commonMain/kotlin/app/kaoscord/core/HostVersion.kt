package app.kaoscord.core

import app.kaoscord.plugins.Version

private var current: Version? = null

var hostVersion: Version
    get() = current ?: error("Host version read before the platform assigned it")
    set(value) {
        current = value
    }
