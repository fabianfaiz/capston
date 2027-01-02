import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import { initTiDBStorage } from './lib/tidbStorage'
import './index.css'

// Muat seluruh data dari TiDB (/api/kv) sebelum aplikasi dirender agar
// komponen bisa membaca data secara sinkron dari cache TiDB.
initTiDBStorage().finally(() => {
    ReactDOM.createRoot(document.getElementById('root')).render(
        <React.StrictMode>
            <App />
        </React.StrictMode>,
    )
})
