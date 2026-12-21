# Documentazione web PyBitEngine

Sito statico italiano, senza framework o build frontend. Gli esempi mostrano
l'import pubblico previsto per la distribuzione: `from PyBitEngine import ...`.
`import PyBitEngine` non carica DLL; ogni modulo nativo viene caricato al primo
accesso a uno dei suoi simboli. Un import wildcard espande l'intera API.

## Anteprima locale

Dalla cartella principale del repository:

```powershell
python -m http.server 8000 --directory docs/site
```

Apri <http://localhost:8000>. Non serve installare pacchetti JavaScript o
scaricare risorse esterne.

## Aggiornare l'indice API

Su Windows, con le DLL compilate e il pacchetto sorgente importabile:

```powershell
python docs/site/generate_catalog.py
```

Lo script legge le funzioni NORMAL, i puntatori MAX e le varianti batch
esposte dai moduli Python pubblici e rigenera `api-data.js` insieme alla
tabella `_api_exports.py` usata dagli import lazy. Eseguirlo quando cambia
l'API pubblica. Il tutorial e le descrizioni sono mantenuti in `app.js`;
controllarli quando cambia il comportamento di un'API.

Per verificare che entrambi i file generati siano aggiornati senza riscriverli:

```powershell
python docs/site/generate_catalog.py --check
```

## Pubblicazione

Pubblicare il contenuto di `docs/site` come sito statico. `MPL-2.0.txt` è una
copia del testo di licenza incluso nel progetto e mantiene il link valido
anche quando il sito viene ospitato separatamente dal repository.
