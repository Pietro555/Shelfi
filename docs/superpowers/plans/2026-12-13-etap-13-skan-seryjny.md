# Etap 13: skanowanie seryjne – plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Tryb seryjny skanera z listą kodów i ekranem przeglądu „Dodaj wszystkie”.
**Spec:** docs/superpowers/specs/2026-12-13-etap-13-skan-seryjny-design.md

## Global Constraints
UI po polsku; bez nowych zależności; `useBottomPadding` na listach; MB przez istniejącego klienta.

## Review Focus
1. Ten sam kod zeskanowany wielokrotnie → jedna pozycja (test Task 1).
2. Wyjście z przeglądu w trakcie „Dodaj wszystkie” – bez wyjątku, nic nie dodane podwójnie (Task 3).
3. Płyta, która w międzyczasie trafiła na półkę (duplikat) → „Już na półce”, pliki skasowane (Task 3).
4. Błąd sieci przy wyszukiwaniu → pozycja do ponowienia, kolejne kody dalej wyszukiwane (Task 2).
5. Ręczne dodanie z przeglądu → pozycja oznaczona jako dodana (Task 4).

### Task 1: Magazyn listy (`src/batch/batchStore.ts`)
`createBatchStore()`: `add(barcode): BatchItem | null` (null = duplikat), `update(id, patch)`, `remove(id)`,
`clear()`, `getSnapshot()`, `subscribe()`; singleton `batchStore` + `useBatchItems()`. Testy jednostkowe.

### Task 2: Wyszukiwanie pozycji (`src/batch/resolveItem.ts`)
`resolveBarcode(barcode, { findOnShelf, search })` → `{status:'onShelf'|'found'|'many'|'none'|'error', ...}`
(`sortCandidates`, `barcodeOutcome`); `searchItem(store, item, deps)` ustawia stan. Testy.

### Task 3: Dodawanie znalezionych (`src/batch/addFound.ts`)
`addFoundItems(store, deps, onProgress)` po kolei: `loadRelease` → `loadExtras` (rejestr plików) → `addAlbum`;
duplikat → onShelf + kasowanie plików; błąd → error + kasowanie; `isCancelled()` przerywa przed kolejną płytą.

### Task 4: Ekrany
Skaner: przełącznik „Seryjnie”, lista, „Gotowe (N)”. `/add/batch`: sekcje, wybór wydania, ręczne
(`/add/manual?barcode&batch=1` → po zapisie `markAdded` + `router.back()`), „Zakończ”. Testy ekranu przeglądu.

## Zakończenie
typecheck, lint, test, eksport Android, recenzja (opus), PR.
