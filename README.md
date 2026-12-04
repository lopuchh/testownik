# Testownik

Aplikacja webowa do nauki pytań testowych typu ABCD metodą powtórek. Działa w całości
w przeglądarce (bez backendu i kont), bazy pytań to zwykłe pliki `.txt`, a postęp zapisuje się
w pamięci przeglądarki (localStorage) – osobno na każdym urządzeniu.

**Tryby:**

- **Nauka** – pytanie wraca, dopóki nie odpowiesz poprawnie zadaną liczbę razy; błędne pytania
  wracają szybciej i wymagają dodatkowych powtórzeń.
- **Egzamin** – losowe pytania bez podpowiedzi, opcjonalny limit czasu, wynik i przegląd odpowiedzi
  na końcu.
- **Przeglądanie bazy** – wszystkie pytania z poprawnymi odpowiedziami, wyszukiwarka, liczba Twoich błędów.
- **Powtórka błędów** – nauka tylko z pytań, w których się pomyliłeś (od najczęściej mylonych).

Stack: React + TypeScript + Vite, testy w Vitest, style w zwykłym CSS (zmienne CSS, motyw jasny i ciemny).

---

## Format pliku z pytaniami

Każdy plik `.txt` (UTF-8) w folderze `questions/` to osobna baza.

```
# Nazwa bazy (opcjonalna pierwsza linia; jeśli jej brak, nazwą jest nazwa pliku)

Treść pytania, może zajmować
kilka linii
[ ] błędna odpowiedź
[x] poprawna odpowiedź
[ ] błędna odpowiedź

// komentarz – ta linia jest ignorowana
Kolejne pytanie
[x] poprawna
[X] też poprawna
[ ] błędna
```

Zasady:

- Pytania oddziela **co najmniej jedna pusta linia** (komentarz `//` nie jest pustą linią).
- Linie przed pierwszą odpowiedzią tworzą treść pytania (nowe linie są zachowywane).
- Odpowiedź zaczyna się od `[x]`, `[X]` (poprawna) albo `[ ]` (błędna); spacje na początku są dozwolone.
- Linia bez znacznika po odpowiedziach jest **ciągiem dalszym poprzedniej odpowiedzi**.
- Jedna poprawna odpowiedź → pytanie jednokrotnego wyboru, kilka → wielokrotnego wyboru.
- Liczba odpowiedzi dowolna, minimum 2.
- Pytanie bez treści, z mniej niż 2 odpowiedziami, bez poprawnej odpowiedzi albo z pustą odpowiedzią
  jest **pomijane**, a na ekranie bazy pojawia się lista ostrzeżeń z numerami linii.
- Obsługiwane końce linii CRLF (Windows) i LF oraz znacznik BOM.
- Tylko zwykły tekst – bez obrazków, wzorów i Markdowna.

Ocena odpowiedzi jest zero-jedynkowa: odpowiedź jest poprawna tylko wtedy, gdy zaznaczony zbiór
dokładnie zgadza się ze zbiorem poprawnych odpowiedzi.

Pod każdym pytaniem widać jego **numer w bazie i numer linii w pliku**, więc łatwo znaleźć je w pliku.

### Dodawanie nowej bazy

1. Utwórz plik, np. `questions/historia.txt`, w formacie jak wyżej (kodowanie UTF-8).
2. Lokalnie (`npm run dev`) baza pojawi się po odświeżeniu strony. Na GitHub Pages – po wypchnięciu
   zmian (`git push`), gdy workflow zbuduje stronę od nowa.

Nie trzeba niczego rejestrować: pliki są wykrywane automatycznie przez
`import.meta.glob('/questions/*.txt')` podczas budowania.

### Edycja istniejącej bazy a postęp

Pytania są rozpoznawane po hashu treści i odpowiedzi (łącznie z oznaczeniem `[x]`). Dzięki temu:

- dodanie, usunięcie albo przestawienie pytań **nie kasuje postępu** pozostałych pytań,
- pytanie, w którym zmienisz treść, odpowiedź albo poprawną odpowiedź, jest traktowane jako **nowe**,
- samo formatowanie (dodatkowe spacje, łamanie linii) nie zmienia tożsamości pytania.

---

## Uruchamianie lokalne

Wymagany [Node.js](https://nodejs.org/) w wersji 20 lub nowszej.

```bash
npm install      # jednorazowo
npm run dev      # serwer deweloperski: http://localhost:5173
npm test         # testy jednostkowe (parser, algorytm powtórek, egzamin)
npm run build    # wersja produkcyjna do folderu dist/
npm run preview  # podgląd wersji produkcyjnej: http://localhost:4173
```

### Dostęp z telefonu w sieci lokalnej

Telefon i komputer muszą być w tej samej sieci Wi-Fi.

1. Uruchom serwer dostępny w sieci:

   ```bash
   npm run dev -- --host
   # albo wersja produkcyjna:
   npm run build
   npm run preview -- --host
   ```

2. Vite wypisze adresy, np. `Network: http://192.168.1.23:5173/`. Otwórz ten adres na telefonie.
   (Adres IP komputera sprawdzisz też poleceniem `ipconfig` w Windows – pole „Adres IPv4”).
3. Jeśli strona się nie otwiera, Zapora systemu Windows blokuje połączenie: przy pierwszym
   uruchomieniu zezwól Node.js na dostęp w **sieciach prywatnych** (albo dodaj regułę dla portu
   5173 / 4173) i upewnij się, że sieć Wi-Fi ma w Windows profil „Prywatna”.

Postęp na telefonie i na komputerze jest niezależny (każda przeglądarka ma własny localStorage).
Uwaga: postęp jest przypisany do adresu strony – `localhost` i `192.168.x.x` to dla przeglądarki
dwie różne strony.

---

## Wdrożenie na GitHub Pages

1. Utwórz repozytorium na GitHubie i wypchnij projekt na gałąź `main`:

   ```bash
   git init
   git add .
   git commit -m "Testownik"
   git branch -M main
   git remote add origin https://github.com/<login>/<repozytorium>.git
   git push -u origin main
   ```

2. W repozytorium: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. Każdy push do `main` uruchamia workflow `.github/workflows/deploy.yml`: instaluje zależności,
   uruchamia testy, buduje aplikację i publikuje ją pod adresem
   `https://<login>.github.io/<repozytorium>/`.

`base: './'` w `vite.config.ts` sprawia, że aplikacja działa pod dowolną ścieżką (także jako strona
projektu na GitHub Pages) bez zmiany konfiguracji. Warto dodać do repozytorium `package-lock.json`
(powstaje po `npm install`) – workflow użyje wtedy szybszego i powtarzalnego `npm ci`.

Pamiętaj, że repozytorium publiczne (wymagane dla GitHub Pages na darmowym koncie) oznacza,
że pliki z pytaniami są widoczne dla każdego.

---

## Jak działa nauka

Ustawienia (zapamiętywane osobno dla każdej bazy):

| Ustawienie | Domyślnie | Znaczenie |
| --- | --- | --- |
| Powtórzeń do opanowania | 2 | Ile poprawnych odpowiedzi potrzeba, żeby opanować pytanie. |
| Dodatkowe powtórzenia po błędzie | 1 | O ile rośnie licznik pytania po błędzie. |
| Maksymalna liczba powtórzeń | 5 | Górny limit licznika pytania. |
| Szybki powrót po błędzie | 3 | Błędne pytanie wraca po tylu innych pytaniach (0 = wyłączone). |
| Pokazuj pytania wielokrotnego wyboru | tak | Radio dla jednej poprawnej, checkboxy z dopiskiem dla kilku. Wyłączone: zawsze checkboxy bez wskazówki. |
| Tasuj kolejność odpowiedzi | tak | Losowa kolejność odpowiedzi przy każdym pokazaniu pytania. |

Algorytm:

- każde pytanie startuje z licznikiem równym liczbie powtórzeń do opanowania,
- poprawna odpowiedź zmniejsza licznik o 1; przy 0 pytanie jest opanowane i wypada z puli,
- błędna odpowiedź: `licznik = min(licznik + kara, maksimum)`, a pytanie wraca po N innych pytaniach
  (wcześniej, jeśli w puli zostało mniej pytań),
- kolejne pytanie: najpierw pytania z kolejki szybkiego powrotu, których termin minął, a w przeciwnym
  razie losowe pytanie z puli; nigdy to samo pytanie dwa razy pod rząd (chyba że zostało jedno),
- sesja kończy się, gdy wszystkie pytania są opanowane.

Postęp zapisuje się po każdej odpowiedzi. Po powrocie do bazy z niezakończoną sesją aplikacja
proponuje **Kontynuuj** albo **Zacznij od nowa**. Błędy z nauki i z egzaminów (pytania z błędną
odpowiedzią; pytania pominięte w egzaminie się nie liczą) trafiają do statystyk bazy, z których
korzysta powtórka błędów i przeglądanie bazy.

### Skróty klawiszowe (komputer)

| Klawisz | Działanie |
| --- | --- |
| 1–9 | zaznacz / odznacz odpowiedź |
| Enter | Sprawdź / Dalej (w egzaminie: następne pytanie) |
| ← / → | poprzednie / następne pytanie (egzamin) |

---

## Struktura projektu

```
├─ .github/workflows/deploy.yml   publikacja na GitHub Pages
├─ questions/                     bazy pytań (*.txt)
├─ public/favicon.svg
├─ src/
│  ├─ lib/                        czysta logika w TypeScript (bez Reacta)
│  │  ├─ parser.ts                parser plików z pytaniami
│  │  ├─ hash.ts                  identyfikatory pytań (hash treści)
│  │  ├─ learn.ts                 algorytm powtórek
│  │  ├─ exam.ts                  egzamin: losowanie, ocena
│  │  ├─ grading.ts               ocena odpowiedzi
│  │  ├─ stats.ts                 statystyki błędów
│  │  ├─ storage.ts               zapis w localStorage (odporny na brak dostępu)
│  │  ├─ banks.ts                 wykrywanie i wczytywanie baz
│  │  ├─ random.ts, format.ts, types.ts
│  │  └─ __tests__/               testy Vitest
│  ├─ components/                 karty odpowiedzi, pola formularzy, motyw, skróty
│  ├─ screens/                    ekrany aplikacji
│  ├─ App.tsx                     nawigacja między ekranami
│  ├─ main.tsx
│  └─ styles.css
├─ index.html
├─ vite.config.ts
└─ package.json
```

Dane w localStorage (prefiks `testownik:v1:`): `<baza>:session` (niezakończona sesja nauki),
`<baza>:stats` (błędy w pytaniach), `<baza>:settings` (ostatnie ustawienia) oraz `theme` (motyw).
Aby wyczyścić cały postęp na urządzeniu, usuń dane witryny w ustawieniach przeglądarki.
