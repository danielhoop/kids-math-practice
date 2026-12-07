import android from "./android.json";

const shared = {
  "Times Tables": "app_name",
  "Choose an operation": "operator_prompt",
  Addition: "addition",
  Subtraction: "subtraction",
  Multiplication: "multiplication",
  Division: "division",
  Mixed: "mixed_setup_title",
  "Highest number": "highest_number",
  "Highest result": "highest_result",
  "Lowest result": "lowest_result",
  "Ordered numbers": "ordered_numbers",
  "Exclude 1 and 10": "without_one_and_ten",
  "Swap multiplication factors": "swap_positions",
  "Detailed mode": "detailed_mode",
  "Early error detection": "early_error_detection",
  "Enter the carry before the main digit": "carry_first",
  "Number of addends": "number_of_addends",
  "Lowest number in the calculation": "multiplication_minimum_input",
  "Division practice": "division_practice",
  "Division with large numbers": "division_large_numbers",
  "Multiplication with large numbers": "multiplication_large_numbers",
  "Highest dividend": "division_max_dividend",
  "Highest divisor": "division_max_divisor",
  "Allow remainders": "division_include_remainders",
  "Auto-enter": "auto_enter",
  Start: "start",
  Continue: "continue_label",
  Leave: "leave",
  "Leave this practice set?": "leave_set",
  "Your current round will be discarded.": "leave_progress_warning",
  "Practice complete": "great_work",
  "Perfect round!": "perfect_round",
  History: "history",
  Minutes: "minutes",
  "Start timer": "start_timer",
  "Start stopwatch": "start_new_stopwatch",
  "No completed sessions yet.": "no_finished_timers",
  "Keep current clock": "keep_current",
  "Replace the current clock?": "active_clock_title",
  "Confirm PIN": "repeat_pin",
  "Change PIN": "change_pin",
  Language: "language",
  "Repeat errors": "repeat_erroneous_result_times",
  "Mix correct calculations into review": "mix_correct_review",
  "Strategy hints": "show_hints",
  "Minimum addition result": "minimum_result",
  "Minimum subtraction minuend": "minimum_input",
  "Maximum subtraction result": "maximum_result",
  "Incorrect PIN.": "incorrect_pin",
  "PINs do not match.": "pins_do_not_match",
  "Maximum result must be below minimum minuend.":
    "maximum_result_less_than_minimum_input",
} as const;

const web = {
  "Multiplication practice": ["Multiplikation üben", "Practicar multiplicación", "Entraînement à la multiplication", "Esercizi di moltiplicazione", "Vermenigvuldigen oefenen"],
  Carry: ["Übertrag", "Llevada", "Retenue", "Riporto", "Onthouden"],
  Borrow: ["Entbündeln", "Préstamo", "Emprunt", "Prestito", "Lenen"],
  "Result sign": ["Vorzeichen", "Signo", "Signe", "Segno", "Teken"],
  "Skip box": ["Feld überspringen", "Saltar casilla", "Passer la case", "Salta casella", "Vak overslaan"],
  "Dark mode": [
    "Dunkler Modus",
    "Modo oscuro",
    "Mode sombre",
    "Modalità scura",
    "Donkere modus",
  ],
  "Light mode": [
    "Heller Modus",
    "Modo claro",
    "Mode clair",
    "Modalità chiara",
    "Lichte modus",
  ],
  "← Home": ["← Startseite", "← Inicio", "← Accueil", "← Home", "← Start"],
  "← Back": ["← Zurück", "← Atrás", "← Retour", "← Indietro", "← Terug"],
  "← Leave": ["← Aufhören", "← Salir", "← Quitter", "← Esci", "← Verlaten"],
  Leave: ["Aufhören"],
  "Leave this practice set?": ["Mit dieser Übung aufhören?"],
  "Your answer": [
    "Deine Antwort",
    "Tu respuesta",
    "Ta réponse",
    "La tua risposta",
    "Je antwoord",
  ],
  Submit: [
    "Antwort prüfen",
    "Comprobar",
    "Vérifier",
    "Verifica",
    "Controleren",
  ],
  "Time is up!": [
    "Die Zeit ist um!",
    "¡Se acabó el tiempo!",
    "Temps écoulé !",
    "Tempo scaduto!",
    "De tijd is om!",
  ],
  Timer: ["Timer", "Temporizador", "Minuteur", "Timer", "Timer"],
  Stopwatch: [
    "Stoppuhr",
    "Cronómetro",
    "Chronomètre",
    "Cronometro",
    "Stopwatch",
  ],
  "Stop current clock": [
    "Zeitmessung stoppen",
    "Detener el reloj",
    "Arrêter le chrono",
    "Ferma il cronometro",
    "Stop de klok",
  ],
  Replace: ["Ersetzen", "Reemplazar", "Remplacer", "Sostituisci", "Vervangen"],
  "Save settings": [
    "Einstellungen speichern",
    "Guardar ajustes",
    "Enregistrer les réglages",
    "Salva impostazioni",
    "Instellingen opslaan",
  ],
  "Settings saved.": [
    "Einstellungen gespeichert.",
    "Ajustes guardados.",
    "Réglages enregistrés.",
    "Impostazioni salvate.",
    "Instellingen opgeslagen.",
  ],
  "New PIN": [
    "Neue PIN",
    "Nuevo PIN",
    "Nouveau code PIN",
    "Nuovo PIN",
    "Nieuwe pincode",
  ],
  "Leading digits": [
    "Erste Ziffern",
    "Primeras cifras",
    "Premiers chiffres",
    "Prime cifre",
    "Eerste cijfers",
  ],
  Hint: ["Tipp", "Pista", "Indice", "Suggerimento", "Tip"],
  Table: ["Reihe", "Tabla", "Table", "Tabellina", "Tafel"],
  "Highest input": [
    "Grösste Zahl",
    "Número máximo",
    "Nombre maximal",
    "Numero massimo",
    "Hoogste getal",
  ],
  "Highest minuend": [
    "Grösster Minuend",
    "Minuendo máximo",
    "Plus grand nombre de départ",
    "Minuendo massimo",
    "Hoogste aftrektal",
  ],
  "Enter a whole number.": [
    "Gib eine ganze Zahl ein.",
    "Introduce un número entero.",
    "Saisis un nombre entier.",
    "Inserisci un numero intero.",
    "Voer een geheel getal in.",
  ],
  "No questions are available for these settings.": [
    "Für diese Einstellungen gibt es keine Aufgaben.",
    "No hay ejercicios con estos ajustes.",
    "Aucun exercice avec ces réglages.",
    "Nessun esercizio con queste impostazioni.",
    "Geen opgaven met deze instellingen.",
  ],
  "Retry saving": [
    "Speichern erneut versuchen",
    "Reintentar guardar",
    "Réessayer l’enregistrement",
    "Riprova a salvare",
    "Opnieuw opslaan",
  ],
  "Ready for offline practice": [
    "Offline verfügbar",
    "Listo para practicar sin conexión",
    "Prêt pour la pratique hors ligne",
    "Disponibile offline",
    "Klaar om offline te oefenen",
  ],
  Cancel: ["Abbrechen", "Cancelar", "Annuler", "Annulla", "Annuleren"],
  Correct: ["Richtig", "Correcto", "Correct", "Corretto", "Goed"],
  "Create a numeric PIN to protect settings.": [
    "Erstelle eine PIN aus Ziffern.",
    "Crea un PIN numérico para proteger los ajustes.",
    "Crée un code PIN numérique pour protéger les réglages.",
    "Crea un PIN numerico per proteggere le impostazioni.",
    "Maak een numerieke pincode om instellingen te beveiligen.",
  ],
  "Enter your PIN.": [
    "Gib deine PIN ein.",
    "Introduce tu PIN.",
    "Saisis ton code PIN.",
    "Inserisci il PIN.",
    "Voer je pincode in.",
  ],
  "Enter a numeric PIN.": [
    "Gib eine PIN aus Ziffern ein.",
    "Introduce un PIN numérico.",
    "Saisis un code PIN numérique.",
    "Inserisci un PIN numerico.",
    "Voer een numerieke pincode in.",
  ],
  "Unable to verify PIN.": [
    "Die PIN konnte nicht geprüft werden.",
    "No se pudo verificar el PIN.",
    "Impossible de vérifier le code PIN.",
    "Impossibile verificare il PIN.",
    "Kan de pincode niet controleren.",
  ],
  "Enter matching numeric PINs.": [
    "Gib zweimal dieselbe PIN aus Ziffern ein.",
    "Introduce dos PIN numéricos iguales.",
    "Saisis deux codes PIN numériques identiques.",
    "Inserisci due PIN numerici uguali.",
    "Voer twee gelijke numerieke pincodes in.",
  ],
  "PIN changed.": [
    "Die PIN wurde geändert.",
    "PIN cambiado.",
    "Code PIN modifié.",
    "PIN modificato.",
    "Pincode gewijzigd.",
  ],
  "Unable to change PIN.": [
    "Die PIN konnte nicht geändert werden.",
    "No se pudo cambiar el PIN.",
    "Impossible de modifier le code PIN.",
    "Impossibile modificare il PIN.",
    "Kan de pincode niet wijzigen.",
  ],
  "Multiplication sign": [
    "Multiplikationszeichen",
    "Signo de multiplicación",
    "Signe de multiplication",
    "Segno di moltiplicazione",
    "Vermenigvuldigingsteken",
  ],
  "Division sign": [
    "Divisionszeichen",
    "Signo de división",
    "Signe de division",
    "Segno di divisione",
    "Deelteken",
  ],
  "This PIN is a local deterrent; anyone with access to browser data can alter or clear it.":
    [
      "Die PIN schützt nur in diesem Browser. Wer Zugriff auf die Browserdaten hat, kann sie ändern oder löschen.",
      "El PIN protege los ajustes en este navegador. Quien tenga acceso a sus datos puede cambiarlo o borrarlo.",
      "Le code protège les réglages dans ce navigateur. Toute personne ayant accès à ses données peut le modifier ou le supprimer.",
      "Il PIN protegge le impostazioni in questo browser. Chi accede ai dati del browser può cambiarlo o cancellarlo.",
      "De pincode beschermt de instellingen in deze browser. Wie toegang heeft tot de browsergegevens kan hem wijzigen of wissen.",
    ],
  "Enter a number within the allowed range.": [
    "Gib eine Zahl im erlaubten Bereich ein.",
    "Introduce un número dentro del intervalo permitido.",
    "Saisis un nombre dans la plage autorisée.",
    "Inserisci un numero nell’intervallo consentito.",
    "Voer een getal binnen het toegestane bereik in.",
  ],
  "Choose exactly one addition limit": [
    "Gib genau eine Grenze für die Addition ein.",
    "Indica un solo límite para la suma.",
    "Indique une seule limite pour l’addition.",
    "Indica un solo limite per l’addizione.",
    "Kies precies één grens voor optellen.",
  ],
  "Enter both subtraction limits.": [
    "Gib beide Grenzen für die Subtraktion ein.",
    "Indica ambos límites de la resta.",
    "Indique les deux limites de la soustraction.",
    "Indica entrambi i limiti della sottrazione.",
    "Voer beide grenzen voor aftrekken in.",
  ],
  "Invalid subtraction limits": [
    "Das kleinste Ergebnis muss unter dem grössten Minuenden liegen.",
    "El resultado mínimo debe ser menor que el minuendo máximo.",
    "Le résultat minimal doit être inférieur au plus grand nombre de départ.",
    "Il risultato minimo deve essere inferiore al minuendo massimo.",
    "De laagste uitkomst moet kleiner zijn dan het hoogste aftrektal.",
  ],
  "The minuend is below the educator minimum.": [
    "Der Minuend liegt unter der eingestellten Untergrenze.",
    "El minuendo es menor que el mínimo configurado.",
    "Le nombre de départ est inférieur au minimum configuré.",
    "Il minuendo è inferiore al minimo impostato.",
    "Het aftrektal is kleiner dan het ingestelde minimum.",
  ],
  "The lowest result is above the educator limit.": [
    "Das kleinste Ergebnis liegt über der eingestellten Obergrenze.",
    "El resultado mínimo supera el máximo configurado.",
    "Le résultat minimal dépasse le maximum configuré.",
    "Il risultato minimo supera il massimo impostato.",
    "De laagste uitkomst is groter dan het ingestelde maximum.",
  ],
  "This table is disabled.": [
    "Diese Reihe ist gesperrt.",
    "Esta tabla está desactivada.",
    "Cette table est désactivée.",
    "Questa tabellina è disattivata.",
    "Deze tafel is uitgeschakeld.",
  ],
  "Enter a valid highest number.": [
    "Gib eine gültige Höchstzahl ein.",
    "Introduce un número máximo válido.",
    "Saisis un nombre maximal valide.",
    "Inserisci un numero massimo valido.",
    "Voer een geldig hoogste getal in.",
  ],
  "Read-only in this tab. You can practice temporarily without saving.": [
    "Dieser Tab kann nur lesen. Du kannst hier vorübergehend ohne Speichern üben.",
    "Esta pestaña es de solo lectura. Puedes practicar temporalmente sin guardar.",
    "Cet onglet est en lecture seule. Tu peux t’entraîner temporairement sans sauvegarder.",
    "Questa scheda è di sola lettura. Puoi esercitarti temporaneamente senza salvare.",
    "Dit tabblad is alleen-lezen. Je kunt tijdelijk oefenen zonder op te slaan.",
  ],
  "Storage coordination is unavailable. Practice is temporary.": [
    "Der gemeinsame Speicher ist nicht verfügbar. Übungen sind vorübergehend.",
    "El almacenamiento compartido no está disponible. La práctica es temporal.",
    "Le stockage partagé est indisponible. L’entraînement est temporaire.",
    "La memoria condivisa non è disponibile. La pratica è temporanea.",
    "Gedeelde opslag is niet beschikbaar. Oefenen is tijdelijk.",
  ],
  "Progress could not be saved. It is still available to retry in this tab.": [
    "Der Fortschritt konnte nicht gespeichert werden. Versuche es in diesem Tab erneut.",
    "No se pudo guardar el progreso. Puedes intentarlo de nuevo en esta pestaña.",
    "La progression n’a pas été enregistrée. Tu peux réessayer dans cet onglet.",
    "Impossibile salvare i progressi. Puoi riprovare in questa scheda.",
    "De voortgang kon niet worden opgeslagen. Probeer het opnieuw in dit tabblad.",
  ],
  "The change could not be saved. Check browser storage and try again.": [
    "Die Änderung konnte nicht gespeichert werden. Prüfe den Browserspeicher und versuche es erneut.",
    "No se pudo guardar el cambio. Comprueba el almacenamiento e inténtalo de nuevo.",
    "La modification n’a pas été enregistrée. Vérifie le stockage du navigateur et réessaie.",
    "Impossibile salvare la modifica. Controlla la memoria del browser e riprova.",
    "De wijziging kon niet worden opgeslagen. Controleer de browseropslag en probeer het opnieuw.",
  ],
  "Saved data could not be opened. Existing data has been preserved. Practice is temporary.":
    [
      "Die gespeicherten Daten konnten nicht geöffnet werden. Sie bleiben erhalten. Übungen sind vorübergehend.",
      "No se pudieron abrir los datos guardados. Se han conservado. La práctica es temporal.",
      "Impossible d’ouvrir les données enregistrées. Elles ont été conservées. L’entraînement est temporaire.",
      "Impossibile aprire i dati salvati. Sono stati conservati. La pratica è temporanea.",
      "De opgeslagen gegevens konden niet worden geopend. Ze zijn behouden. Oefenen is tijdelijk.",
    ],
  "Progress is saved in this browser. Clearing site data removes it.": [
    "Der Fortschritt bleibt in diesem Browser. Beim Löschen der Websitedaten geht er verloren.",
    "El progreso se guarda en este navegador. Si borras los datos del sitio, se pierde.",
    "La progression est enregistrée dans ce navigateur. Effacer les données du site la supprime.",
    "I progressi sono salvati in questo browser. Cancellare i dati del sito li elimina.",
    "De voortgang wordt in deze browser opgeslagen. Als je sitegegevens wist, verdwijnt de voortgang.",
  ],
  Trophies: ["Pokale", "Trofeos", "Trophées", "Trofei", "Trofeeën"],
  "Question {index} of {total}": [
    "Aufgabe {index} von {total}",
    "Ejercicio {index} de {total}",
    "Exercice {index} sur {total}",
    "Esercizio {index} di {total}",
    "Opgave {index} van {total}",
  ],
} as const;

export function androidMessage(key: keyof (typeof android)["en-US"]): string {
  const locale = document.documentElement.lang as keyof typeof android;
  return (
    (android[locale] as Record<string, string> | undefined)?.[key] ??
    android["en-US"][key]
  );
}

export function androidButton(
  key: "timer_button" | "stopwatch_button" | "settings_button",
): { icon: string; label: string } {
  const [icon, ...words] = androidMessage(key).trim().split(/\s+/);
  return { icon, label: words.join(" ") };
}

export function t(message: string): string {
  const locale = document.documentElement.lang as keyof typeof android;
  const catalog = android[locale];
  if (!catalog || locale === "en-US") return message;
  const index = ["de", "es", "fr", "it", "nl"].indexOf(locale.split("-")[0]);
  const value = web[message as keyof typeof web]?.[index];
  if (value === undefined) {
    const key = shared[message as keyof typeof shared];
    return (key && (catalog as Record<string, string>)[key]) || message;
  }
  return locale.startsWith("de") && locale !== "de-CH"
    ? value.replace(/[Gg]rös/g, (word) => word.slice(0, -1) + "ß")
    : value;
}

export function mistakeMessage(count: number): string {
  const locale = document.documentElement.lang as keyof typeof android;
  const category = new Intl.PluralRules(locale || "en-US").select(count);
  const catalog = android[locale] ?? android["en-US"];
  const noun = category === "one" ? catalog.mistake : catalog.mistakes;
  if (locale === "en-US") return `${count} ${noun}`;
  return catalog.mistakes_format
    .replace("%1$d", String(count))
    .replace("%2$s", noun);
}
