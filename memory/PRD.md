# Rechner - POS App für Kleinunternehmer

## Product Requirements Document (PRD)

### Überblick
**Rechner** ist eine Premium-Kassen-App für Kleinstunternehmer (Kiosk, Snackbar, Marktverkäufer). Die App bietet Verkauf, Produktverwaltung, Schuldenverwaltung, Dashboard und Einstellungen.

### Tech Stack
- **Frontend:** React Native / Expo SDK 54, expo-router
- **Backend:** FastAPI (Python)
- **Database:** MongoDB
- **Auth:** PIN-Lock (lokal) + Google OAuth (vorbereitet)

### Core Entities
| Entity | Beschreibung |
|--------|-------------|
| Product | Produkt mit Name, Preis, Bestand, Kategorie |
| Sale | Verkauf mit Artikeln, Summe, Zahlungsmethode |
| Debt | Schuld mit Kundenname, Betrag, Teilzahlungen |
| InventoryMovement | Bestandsbewegung (Verkauf, Retoure, Korrektur) |

### API Endpoints
| Method | Route | Beschreibung |
|--------|-------|-------------|
| GET | /api/health | Health Check |
| GET | /api/products | Produktliste |
| POST | /api/products | Produkt erstellen |
| PUT | /api/products/{id} | Produkt aktualisieren |
| DELETE | /api/products/{id} | Produkt archivieren |
| POST | /api/products/{id}/stock | Bestand anpassen |
| POST | /api/sales | Verkauf erstellen |
| GET | /api/sales | Verkaufsliste |
| GET | /api/sales/last | Letzter Verkauf |
| PUT | /api/sales/{id}/void | Verkauf stornieren |
| POST | /api/sales/{id}/return | Retoure |
| GET | /api/debts | Schuldenliste |
| POST | /api/debts | Schuld erstellen |
| PUT | /api/debts/{id} | Schuld aktualisieren |
| POST | /api/debts/{id}/payments | Teilzahlung |
| GET | /api/dashboard | Dashboard-Statistiken |
| POST | /api/inventory/count | Inventurzählung |
| POST | /api/demo-data/load | Demo-Daten laden |
| DELETE | /api/demo-data | Alle Daten löschen |

### Business Rules
- Verkauf reduziert Bestand automatisch
- Retoure erhöht Bestand
- Unbezahlte Verkäufe erstellen Schuldeneintrag
- Teilzahlung reduziert Restbetrag
- Restbetrag = 0 → Status "bezahlt"

### Navigation
5-Tab Bottom Navigation:
1. **Verkauf** - POS mit Produktgitter und Warenkorb
2. **Produkte** - CRUD + Bestandsverwaltung
3. **Schulden** - Schulden mit Teilzahlungen
4. **Übersicht** - Dashboard mit KPIs
5. **Einstellungen** - PIN, Datenschutz, Demo-Daten

### Design
- Dark Mode (Glassmorphism)
- Akzentfarben: Cyan (#00F0FF) → Violet (#7000FF)
- Deutsche Benutzeroberfläche
- Euro (€) Währungsformat

### V2 Roadmap
- Cloud-Sync mit Google Auth
- Barcode-Scanner
- Export/Backup
- Push-Benachrichtigungen für Schulden
- Tablet-Optimierung
- Belegdruck
