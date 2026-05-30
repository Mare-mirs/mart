# -*- coding: utf-8 -*-
"""
Logiciel de comptabilité - version moderne sombre (mis à jour)
- Années jusqu'à 2080
- Calendrier en français (tkcalendar locale 'fr_FR' si disponible)
- Montants affichés sans .00 si entiers
- Bouton ⚙ Paramètres (en haut à droite) pour changer :
    * couleur principale de l'interface
    * couleur des lignes Recette
    * couleur des lignes Dépense
Les paramètres sont sauvegardés dans 'parametres.json'
Dépendances recommandées :
    pip install tkcalendar openpyxl
"""

import tkinter as tk
from tkinter import ttk, messagebox, filedialog, colorchooser
from datetime import datetime, date, timedelta
import sqlite3, csv, os, json, locale
from math import isclose

# optional libs
HAVE_TKCAL = False
try:
    from tkcalendar import DateEntry
    HAVE_TKCAL = True
except Exception:
    HAVE_TKCAL = False

HAVE_OPENPYXL = False
try:
    import openpyxl
    from openpyxl.styles import Font, Alignment, PatternFill, Border, Side, numbers
    from openpyxl.utils import get_column_letter
    HAVE_OPENPYXL = True
except Exception:
    HAVE_OPENPYXL = False

# DB file
DB = 'ledger.db'
PARAMS_FILE = 'parametres.json'

# initialize locale to french for tkcalendar if possible
def ensure_french_locale():
    candidates = ['fr_FR.UTF-8', 'fr_FR', 'French_France.1252', 'fr_FR.utf8']
    for c in candidates:
        try:
            locale.setlocale(locale.LC_TIME, c)
            return True
        except Exception:
            continue
    return False

_ = ensure_french_locale()  # best-effort

# ============================
# AJOUT DES FONCTIONS UTILITAIRES
# ============================

def meta_key_caisse(year, month):
    return f"initial_caisse_{year}_{month:02d}"

def meta_key_banque(year, month):
    return f"initial_banque_{year}_{month:02d}"

# DB schema
SCHEMA = """
CREATE TABLE IF NOT EXISTS entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL,
    numero TEXT,
    libelle TEXT,
    reference TEXT,
    type_op TEXT CHECK(type_op IN ('Recette','Dépense')) NOT NULL,
    montant REAL NOT NULL,
    caisse REAL DEFAULT 0.0,
    banque REAL DEFAULT 0.0,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS meta (
    k TEXT PRIMARY KEY,
    v TEXT
);
"""

def init_db(path=DB):
    conn = sqlite3.connect(path)
    cur = conn.cursor()
    cur.executescript(SCHEMA)
    conn.commit()
    return conn

class LedgerDB:
    def __init__(self, path=DB):
        self.conn = init_db(path)

    def add(self, date_iso, numero, lib, ref, type_op, montant, caisse, banque):
        cur = self.conn.cursor()
        cur.execute("INSERT INTO entries(date, numero, libelle, reference, type_op, montant, caisse, banque) VALUES(?,?,?,?,?,?,?,?)",
                    (date_iso, numero, lib, ref, type_op, montant, caisse, banque))
        self.conn.commit()
        return cur.lastrowid

    def delete(self, eid):
        cur = self.conn.cursor()
        cur.execute("DELETE FROM entries WHERE id=?", (eid,))
        self.conn.commit()

    def update(self, eid, date_iso, numero, lib, ref, type_op, montant, caisse, banque):
        cur = self.conn.cursor()
        cur.execute("UPDATE entries SET date=?, numero=?, libelle=?, reference=?, type_op=?, montant=?, caisse=?, banque=? WHERE id=?",
                    (date_iso, numero, lib, ref, type_op, montant, caisse, banque, eid))
        self.conn.commit()

    def update_meta(self, k, v):
        cur = self.conn.cursor()
        cur.execute("INSERT OR REPLACE INTO meta(k,v) VALUES(?,?)", (k, f"{v:.2f}" if isinstance(v, (int, float)) else str(v)))
        self.conn.commit()

    def get_meta(self, k, default=0.0):
        cur = self.conn.cursor()
        cur.execute("SELECT v FROM meta WHERE k=?", (k,))
        r = cur.fetchone()
        if not r:
            return default
        try:
            return float(r[0])
        except:
            return r[0]

    def list_range(self, date_from=None, date_to=None, search=None, order_by='date, id'):
        q = "SELECT id, date, numero, libelle, reference, type_op, montant, caisse, banque FROM entries"
        clauses, params = [], []
        if date_from:
            clauses.append("date(date) >= date(?)"); params.append(date_from)
        if date_to:
            clauses.append("date(date) <= date(?)"); params.append(date_to)
        if search:
            clauses.append("(libelle LIKE ? OR numero LIKE ? OR reference LIKE ?)")
            s = f"%{search}%"; params.extend([s,s,s])
        if clauses:
            q += " WHERE " + " AND ".join(clauses)
        q += f" ORDER BY {order_by}"
        cur = self.conn.cursor()
        cur.execute(q, params)
        return cur.fetchall()

    def list_all(self, order_by='date, id'):
        cur = self.conn.cursor()
        cur.execute(f"SELECT id, date, numero, libelle, reference, type_op, montant, caisse, banque FROM entries ORDER BY {order_by}")
        return cur.fetchall()

# utility formatting: show without .00 if integer
def fmt_amount(n):
    try:
        # treat tiny floats as zero
        if n is None or n == "":
            return ""
        n = float(n)
        if isclose(n, round(n), rel_tol=1e-9, abs_tol=1e-9):
            return f"{int(round(n)):,}".replace(",", " ")
        else:
            # 2 decimals
            return f"{n:,.2f}".replace(",", " ").replace(" ,", ".")  # keep thousands spacing
    except Exception:
            return str(n)

# Helper for excel number format choice
def excel_num_format(value):
    if value is None or value == "":
        return None
    try:
        v = float(value)
        if isclose(v, round(v), rel_tol=1e-9, abs_tol=1e-9):
            return '#,##0'  # integer display
        else:
            return '#,##0.00'
    except:
        return None

# load/save params
def load_params():
    defaults = {
        "main_bg": "#2e2e2e",
        "panel": "#393939",
        "alt": "#333333",
        "fg": "#f1f1f1",
        "btn_blue": "#2b9cff",
        "btn_yellow": "#ffcc00",
        "btn_red": "#ff5c5c",
        "recette_color": "#b6ffb6",
        "depense_color": "#ffb6b6"
    }
    if os.path.exists(PARAMS_FILE):
        try:
            with open(PARAMS_FILE, "r", encoding="utf-8") as f:
                p = json.load(f)
            for k,v in defaults.items():
                if k not in p:
                    p[k] = defaults[k]
            return p
        except Exception:
            return defaults
    else:
        return defaults

def save_params(p):
    try:
        with open(PARAMS_FILE, "w", encoding="utf-8") as f:
            json.dump(p, f, ensure_ascii=False, indent=2)
    except Exception as e:
        print("Impossible d'enregistrer parametres:", e)

# ---------------- UI ----------------
class App(tk.Tk):
    def __init__(self):
        super().__init__()
        self.title("Logiciel de comptabilité - moderne")
        self.geometry("1240x760")
        # load params
        self.params = load_params()
        # colors
        self.bg = self.params.get("main_bg")
        self.panel = self.params.get("panel")
        self.alt = self.params.get("alt")
        self.fg = self.params.get("fg")
        self.btn_blue = self.params.get("btn_blue")
        self.btn_yellow = self.params.get("btn_yellow")
        self.btn_red = self.params.get("btn_red")
        self.recette_color = self.params.get("recette_color")
        self.depense_color = self.params.get("depense_color")

        self.configure(bg=self.bg)
        self.style = ttk.Style(self)
        try:
            self.style.theme_use('clam')
        except:
            pass
        # Treeview base style
        self.style.configure("Treeview", background=self.panel, fieldbackground=self.panel, foreground=self.fg, rowheight=26)
        self.style.map("Treeview", background=[('selected', '#264f73')], foreground=[('selected', 'white')])

        # DB
        self.db = LedgerDB()
        
        # ============================
        # MIGRATION DES ANCIENS SOLDES (UNE SEULE FOIS)
        # ============================
        self.migrate_old_balances()

        # current month/year (for filter + title)
        now = datetime.now()
        self.cur_month = now.month
        self.cur_year = now.year

        # ============================
        # MODIFICATION : Soldes initiaux par mois/année
        # ============================
        # Charger les soldes pour le mois/année courant
        self.initial_caisse = self.db.get_meta(
            meta_key_caisse(self.cur_year, self.cur_month), None
        )
        self.initial_banque = self.db.get_meta(
            meta_key_banque(self.cur_year, self.cur_month), None
        )

        # Report automatique si non définis
        if self.initial_caisse is None or self.initial_banque is None:
            prev_month = self.cur_month - 1
            prev_year = self.cur_year
            if prev_month == 0:
                prev_month = 12
                prev_year -= 1
            
            # Prendre les soldes du mois précédent
            self.initial_caisse = self.db.get_meta(
                meta_key_caisse(prev_year, prev_month), 0.0
            )
            self.initial_banque = self.db.get_meta(
                meta_key_banque(prev_year, prev_month), 0.0
            )
            
            # Sauvegarder pour le mois courant
            self.db.update_meta(
                meta_key_caisse(self.cur_year, self.cur_month),
                self.initial_caisse
            )
            self.db.update_meta(
                meta_key_banque(self.cur_year, self.cur_month),
                self.initial_banque
            )

        self._build_ui()
        self._apply_params_to_ui()
        self.refresh()

    def migrate_old_balances(self):
        """
        Migre les anciens soldes globaux vers le nouveau système par mois
        Cette fonction ne s'exécute qu'une seule fois
        """
        # Vérifier si la migration a déjà été faite
        if self.db.get_meta('migration_done_v2', '0') == '1':
            return
        
        # Récupérer les anciens soldes globaux
        old_caisse = self.db.get_meta('initial_caisse', None)
        old_banque = self.db.get_meta('initial_banque', None)
        
        if old_caisse is not None or old_banque is not None:
            # Pour chaque mois existant dans la base, appliquer les anciens soldes
            cursor = self.db.conn.cursor()
            
            # Récupérer toutes les dates uniques des écritures
            cursor.execute("SELECT DISTINCT strftime('%Y', date) as year, strftime('%m', date) as month FROM entries ORDER BY year, month")
            months = cursor.fetchall()
            
            for year_str, month_str in months:
                try:
                    year = int(year_str)
                    month = int(month_str)
                    
                    # Appliquer les anciens soldes à chaque mois
                    if old_caisse is not None:
                        self.db.update_meta(meta_key_caisse(year, month), old_caisse)
                    if old_banque is not None:
                        self.db.update_meta(meta_key_banque(year, month), old_banque)
                        
                    print(f"Migration: Soldes appliqués pour {year}-{month:02d}")
                    
                except ValueError:
                    continue
            
            # Marquer la migration comme terminée
            self.db.update_meta('migration_done_v2', '1')
            print("Migration des soldes terminée")

    def _build_ui(self):
        # top: title + month selector (right) + params button
        top = tk.Frame(self, bg=self.bg)
        top.pack(fill=tk.X, padx=8, pady=8)
        title_frame = tk.Frame(top, bg=self.bg)
        title_frame.pack(side=tk.LEFT, fill=tk.BOTH, expand=True)
        self.title_lbl = tk.Label(title_frame, text=self._title_text(), bg=self.bg, fg=self.fg, font=("Segoe UI", 18, "bold"))
        self.title_lbl.pack(padx=6, pady=(2,0))

        right = tk.Frame(top, bg=self.bg)
        right.pack(side=tk.RIGHT)
        tk.Label(right, text="Mois :", bg=self.bg, fg=self.fg).pack(side=tk.LEFT)
        months = ["Janvier","Février","Mars","Avril","Mai","Juin","Juillet","Août","Septembre","Octobre","Novembre","Décembre"]
        self.var_month = tk.StringVar(value=months[self.cur_month-1])
        cmb_m = ttk.Combobox(right, values=months, textvariable=self.var_month, state="readonly", width=12)
        cmb_m.pack(side=tk.LEFT, padx=4)
        cmb_m.bind("<<ComboboxSelected>>", lambda e: self._on_month_change())
        tk.Label(right, text="Année :", bg=self.bg, fg=self.fg).pack(side=tk.LEFT, padx=(8,0))
        years = [str(y) for y in range(self.cur_year-60, 2081)]  # wide range up to 2080
        self.var_year = tk.StringVar(value=str(self.cur_year))
        cmb_y = ttk.Combobox(right, values=years, textvariable=self.var_year, state="readonly", width=6)
        cmb_y.pack(side=tk.LEFT, padx=4)
        cmb_y.bind("<<ComboboxSelected>>", lambda e: self._on_month_change())

        # Params button (top-right)
        btn_params = tk.Button(right, text="⚙ Paramètres", bg=self.btn_yellow, fg="black", command=self.open_params)
        btn_params.pack(side=tk.LEFT, padx=(12,0))

        # filter row
        filter_row = tk.Frame(self, bg=self.panel)
        filter_row.pack(fill=tk.X, padx=8, pady=(0,8))
        tk.Label(filter_row, text="Solde initial (Caisse) :", bg=self.panel, fg=self.fg).pack(side=tk.LEFT, padx=6)
        self.var_initial_caisse = tk.StringVar(value=f"{self.initial_caisse:.2f}")
        ttk.Entry(filter_row, textvariable=self.var_initial_caisse, width=12).pack(side=tk.LEFT)
        tk.Label(filter_row, text="  Solde initial (Banque) :", bg=self.panel, fg=self.fg).pack(side=tk.LEFT, padx=6)
        self.var_initial_banque = tk.StringVar(value=f"{self.initial_banque:.2f}")
        ttk.Entry(filter_row, textvariable=self.var_initial_banque, width=12).pack(side=tk.LEFT)
        tk.Button(filter_row, text="Appliquer", bg=self.btn_yellow, fg="black", font=("Segoe UI",9,"bold"), command=self.apply_initial).pack(side=tk.LEFT, padx=6)

        tk.Label(filter_row, text="   Recherche :", bg=self.panel, fg=self.fg).pack(side=tk.LEFT, padx=8)
        self.var_search = tk.StringVar()
        ttk.Entry(filter_row, textvariable=self.var_search, width=30).pack(side=tk.LEFT)
        tk.Button(filter_row, text="Filtrer", bg=self.btn_blue, fg="white", font=("Segoe UI",9,"bold"), command=self.refresh).pack(side=tk.LEFT, padx=6)
        tk.Button(filter_row, text="Réinitialiser filtres", bg=self.btn_blue, fg="white", font=("Segoe UI",9,"bold"), command=self.reset_filters).pack(side=tk.RIGHT, padx=6)

        # entry form
        form = tk.Frame(self, bg=self.bg)
        form.pack(fill=tk.X, padx=8, pady=6)
        labels = ["Date", "Numéro", "Libellé", "Réf pièce", "Type", "Montant", "Ventilation"]
        for i,l in enumerate(labels):
            tk.Label(form, text=l, bg=self.bg, fg=self.fg).grid(row=0, column=i, padx=6, sticky="w")

        # Date entry (DateEntry if available)
        if HAVE_TKCAL:
            # try locale 'fr' for DateEntry
            try:
                self.date_entry = DateEntry(form, date_pattern='dd/mm/yyyy', width=12, locale='fr_FR')
            except Exception:
                # fallback
                self.date_entry = DateEntry(form, date_pattern='dd/mm/yyyy', width=12)
            self.date_entry.grid(row=1, column=0, padx=6, pady=4)
        else:
            self.var_date = tk.StringVar(value=datetime.now().strftime("%d/%m/%Y"))
            ttk.Entry(form, textvariable=self.var_date, width=12).grid(row=1, column=0, padx=6, pady=4)

        self.var_num = tk.StringVar()
        ttk.Entry(form, textvariable=self.var_num, width=10).grid(row=1, column=1)
        self.var_lib = tk.StringVar()
        ttk.Entry(form, textvariable=self.var_lib, width=40).grid(row=1, column=2)
        self.var_ref = tk.StringVar()
        ttk.Entry(form, textvariable=self.var_ref, width=12).grid(row=1, column=3)
        self.var_type = tk.StringVar(value="Recette")
        ttk.Combobox(form, textvariable=self.var_type, values=["Recette","Dépense"], state="readonly", width=10).grid(row=1, column=4, padx=6)
        self.var_mont = tk.StringVar(value="0.00")
        ttk.Entry(form, textvariable=self.var_mont, width=12).grid(row=1, column=5)
        self.var_vent = tk.StringVar(value="Caisse")
        vent_cmb = ttk.Combobox(form, textvariable=self.var_vent, values=["Caisse","Banque","Partager"], state="readonly", width=10)
        vent_cmb.grid(row=1, column=6, padx=6)
        vent_cmb.bind("<<ComboboxSelected>>", lambda e: self._on_vent())

        # montant caisse (hidden unless Partager)
        self.var_caisse_share = tk.StringVar(value="0.00")
        self.caisse_lbl = tk.Label(form, text="Montant caisse", bg=self.bg, fg=self.fg)
        self.caisse_entry = ttk.Entry(form, textvariable=self.var_caisse_share, width=12)
        # not placed initially; _on_vent will show/hide
        self._on_vent()

        tk.Button(form, text="Ajouter", bg=self.btn_blue, fg="white", font=("Segoe UI",9,"bold"), command=self.add_entry).grid(row=1, column=8, padx=8)
        tk.Button(form, text="Modifier sélection", bg=self.btn_blue, fg="white", font=("Segoe UI",9,"bold"), command=self.edit_entry).grid(row=1, column=9, padx=6)

        # Treeview table (columns like Excel model)
        cols = ("id", "date", "num_rec", "num_dep", "libelle", "reference", "mont_rec", "mont_dep", "solde", "caisse", "banque")
        self.tree = ttk.Treeview(self, columns=cols, show="headings", selectmode="browse")
        headings = {
            "id":"id",
            "date":"Dates",
            "num_rec":"Numéros Recettes",
            "num_dep":"Numéros Dépenses",
            "libelle":"LIBELLÉS",
            "reference":"Références des pièces",
            "mont_rec":"Montant Recettes",
            "mont_dep":"Montant Dépenses",
            "solde":"Soldes",
            "caisse":"Caisse",
            "banque":"Banque"
        }
        for c in cols:
            self.tree.heading(c, text=headings[c])
            if c=="libelle":
                self.tree.column(c, width=380, anchor="w")
            elif c in ("date", "num_rec","num_dep","reference"):
                self.tree.column(c, width=110, anchor="w")
            else:
                self.tree.column(c, width=110, anchor="e")
        self.tree.pack(fill=tk.BOTH, expand=True, padx=8, pady=6)
        self.tree.bind("<Double-1>", lambda e: self.edit_entry())

        # tags
        self.tree.tag_configure('odd', background=self.panel, foreground=self.fg)
        self.tree.tag_configure('even', background=self.alt, foreground=self.fg)
        self.tree.tag_configure('recette', foreground=self.recette_color)
        self.tree.tag_configure('depense', foreground=self.depense_color)

        # bottom bar: totals and actions
        bottom = tk.Frame(self, bg=self.bg)
        bottom.pack(fill=tk.X, padx=8, pady=(0,8))
        self.var_totals = tk.StringVar(value="Solde courant: 0    Caisse: 0    Banque: 0    Recettes: 0    Dépenses: 0    Reste: 0")
        tk.Label(bottom, textvariable=self.var_totals, bg=self.bg, fg=self.fg, font=("Segoe UI",10,"bold")).pack(side=tk.LEFT)

        act = tk.Frame(bottom, bg=self.bg)
        act.pack(side=tk.RIGHT)
        tk.Button(act, text="Backup DB", bg=self.btn_yellow, fg="black", font=("Segoe UI",9,"bold"), command=self.backup_db).pack(side=tk.RIGHT, padx=6)
        tk.Button(act, text="Exporter Excel", bg=self.btn_yellow, fg="black", font=("Segoe UI",9,"bold"), command=self.export_excel).pack(side=tk.RIGHT, padx=6)
        tk.Button(act, text="Sauvegarder CSV", bg=self.btn_yellow, fg="black", font=("Segoe UI",9,"bold"), command=self.export_csv).pack(side=tk.RIGHT, padx=6)
        tk.Button(act, text="Supprimer sélection", bg=self.btn_red, fg="white", font=("Segoe UI",9,"bold"), command=self.delete_selected).pack(side=tk.RIGHT, padx=6)

        self.status = tk.StringVar(value="Prêt")
        tk.Label(self, textvariable=self.status, bg=self.panel, fg=self.fg, anchor="w").pack(fill=tk.X, side=tk.BOTTOM)

    def _title_text(self):
        months = ["JANVIER","FÉVRIER","MARS","AVRIL","MAI","JUIN","JUILLET","AOÛT","SEPTEMBRE","OCTOBRE","NOVEMBRE","DÉCEMBRE"]
        return f"📘  BILAN DU MOIS DE {months[self.cur_month-1]} {self.cur_year}"

    def _on_month_change(self):
        months = ["Janvier","Février","Mars","Avril","Mai","Juin","Juillet","Août","Septembre","Octobre","Novembre","Décembre"]
        try:
            self.cur_month = months.index(self.var_month.get()) + 1
        except ValueError:
            pass
        try:
            self.cur_year = int(self.var_year.get())
        except Exception:
            pass
        
        # ============================
        # MODIFICATION : Recharger les soldes pour le nouveau mois
        # ============================
        self.initial_caisse = self.db.get_meta(
            meta_key_caisse(self.cur_year, self.cur_month), None
        )
        self.initial_banque = self.db.get_meta(
            meta_key_banque(self.cur_year, self.cur_month), None
        )

        # Report auto si vide
        if self.initial_caisse is None or self.initial_banque is None:
            prev_month = self.cur_month - 1
            prev_year = self.cur_year
            if prev_month == 0:
                prev_month = 12
                prev_year -= 1

            self.initial_caisse = self.db.get_meta(
                meta_key_caisse(prev_year, prev_month), 0.0
            )
            self.initial_banque = self.db.get_meta(
                meta_key_banque(prev_year, prev_month), 0.0
            )

            self.db.update_meta(
                meta_key_caisse(self.cur_year, self.cur_month),
                self.initial_caisse
            )
            self.db.update_meta(
                meta_key_banque(self.cur_year, self.cur_month),
                self.initial_banque
            )

        # Mettre à jour les champs d'affichage
        self.var_initial_caisse.set(f"{self.initial_caisse:.2f}")
        self.var_initial_banque.set(f"{self.initial_banque:.2f}")

        self.title_lbl.config(text=self._title_text())
        self.refresh()

    def _on_vent(self):
        if self.var_vent.get() == "Partager":
            self.caisse_lbl.grid(row=0, column=7, padx=6, sticky="w")
            self.caisse_entry.grid(row=1, column=7, padx=6)
        else:
            try:
                self.caisse_lbl.grid_forget()
                self.caisse_entry.grid_forget()
            except:
                pass

    def apply_initial(self):
        try:
            c = float(self.var_initial_caisse.get())
            b = float(self.var_initial_banque.get())
        except:
            messagebox.showerror("Erreur", "Solde initial invalide")
            return
        self.initial_caisse = c
        self.initial_banque = b
        
        # ============================
        # MODIFICATION : Sauvegarder les soldes par mois/année
        # ============================
        self.db.update_meta(
            meta_key_caisse(self.cur_year, self.cur_month), c
        )
        self.db.update_meta(
            meta_key_banque(self.cur_year, self.cur_month), b
        )
        
        self.refresh()
        self.status.set("Solde initial enregistré pour ce mois")

    def reset_filters(self):
        self.var_search.set("")
        self.refresh()

    def _parse_display_to_iso(self, s):
        s = s.strip()
        if not s:
            return None
        try:
            if "/" in s:
                d = datetime.strptime(s, "%d/%m/%Y").date()
            else:
                d = datetime.strptime(s, "%Y-%m-%d").date()
            return d.isoformat()
        except:
            return None

    def _iso_to_display(self, iso):
        try:
            d = datetime.fromisoformat(iso).date()
            return d.strftime("%d/%m/%Y")
        except:
            return iso

    # CRUD
    def add_entry(self):
        # date
        if HAVE_TKCAL and hasattr(self, 'date_entry'):
            raw = self.date_entry.get_date().strftime("%d/%m/%Y")
        else:
            raw = getattr(self, 'var_date', tk.StringVar(value="")).get()
        iso = self._parse_display_to_iso(raw)
        if not iso:
            messagebox.showerror("Erreur", "Date invalide (jj/mm/aaaa)")
            return
        numero = self.var_num.get().strip()
        lib = self.var_lib.get().strip()
        ref = self.var_ref.get().strip()
        type_op = self.var_type.get()
        try:
            mont = float(self.var_mont.get())
        except:
            messagebox.showerror("Erreur", "Montant invalide")
            return
        vent = self.var_vent.get()
        # we store caisse/banque values as positive for receipts, negative for expenses
        if vent == "Caisse":
            caisse_amt = mont if type_op=="Recette" else -abs(mont)
            banque_amt = 0.0
        elif vent == "Banque":
            banque_amt = mont if type_op=="Recette" else -abs(mont)
            caisse_amt = 0.0
        else:
            try:
                c_sh = float(self.var_caisse_share.get())
            except:
                messagebox.showerror("Erreur", "Montant caisse partagé invalide")
                return
            b_sh = mont - c_sh
            if abs(c_sh) > abs(mont) + 1e-9:
                messagebox.showerror("Erreur", "Montant caisse partagé supérieur au montant total")
                return
            if type_op=="Recette":
                caisse_amt = c_sh; banque_amt = b_sh
            else:
                caisse_amt = -abs(c_sh); banque_amt = -abs(b_sh)
        # store montant as absolute (human amount), but ventilation fields may be signed for logic
        self.db.add(iso, numero, lib, ref, type_op, abs(mont), caisse_amt, banque_amt)
        self._clear_form()
        self.status.set("Écriture ajoutée")
        self.refresh()

    def edit_entry(self):
        sel = self.tree.selection()
        if not sel:
            messagebox.showwarning("Avertissement", "Aucune écriture sélectionnée")
            return
        item = self.tree.item(sel[0])
        eid = item['values'][0]
        cur = self.db.conn.cursor()
        cur.execute("SELECT id, date, numero, libelle, reference, type_op, montant, caisse, banque FROM entries WHERE id=?", (eid,))
        r = cur.fetchone()
        if not r:
            messagebox.showerror("Erreur", "Écriture introuvable")
            return
        EditDialog(self, r, self.db, on_saved=self.refresh)

    def delete_selected(self):
        sel = self.tree.selection()
        if not sel:
            messagebox.showwarning("Avertissement", "Aucune écriture sélectionnée")
            return
        item = self.tree.item(sel[0])
        eid = item['values'][0]
        if messagebox.askyesno("Confirmer", "Supprimer l'écriture sélectionnée ?"):
            self.db.delete(eid)
            self.refresh()
            self.status.set("Écriture supprimée")

    def _clear_form(self):
        self.var_num.set(""); self.var_lib.set(""); self.var_ref.set("")
        self.var_mont.set("0.00"); self.var_caisse_share.set("0.00")

    # Display & export
    def refresh(self):
        # compute date range from selected month
        try:
            y = int(self.var_year.get()) if self.var_year.get().isdigit() else self.cur_year
        except:
            y = self.cur_year
        m = ["Janvier","Février","Mars","Avril","Mai","Juin","Juillet","Août","Septembre","Octobre","Novembre","Décembre"].index(self.var_month.get()) + 1
        date_from = date(y,m,1).isoformat()
        if m==12:
            date_to = date(y+1,1,1) - timedelta(days=1)
        else:
            date_to = date(y,m+1,1) - timedelta(days=1)
        date_to_iso = date_to.isoformat()
        search = self.var_search.get().strip() or None
        rows = self.db.list_range(date_from=date_from, date_to=date_to_iso, search=search, order_by='date, id')

        # clear tree
        for it in self.tree.get_children():
            self.tree.delete(it)

        # start with initial balances (separate)
        solde_caisse = self.initial_caisse
        solde_banque = self.initial_banque

        # totals for footer
        total_recettes = 0.0
        total_depenses = 0.0

        odd = True
        # initial line: show report
        # IMPORTANT: Soldes column shows SOLDE CAISSE (banque is shown separately)
        self.tree.insert("", "end", values=(0, "--", "--", "--", "Report: Solde initial", "--", "--", fmt_amount(solde_caisse), fmt_amount(solde_caisse - solde_banque), fmt_amount(solde_banque)), tags=('even',))
        for r in rows:
            eid, d_iso, num, lib, ref, typ, mont, caisse, banque = r
            d_disp = self._iso_to_display(d_iso)

            # accumulate totals (montants are stored positive in montant column)
            if typ == "Recette":
                total_recettes += float(mont or 0.0)
            else:
                total_depenses += float(mont or 0.0)

            # Update running balances: caisse column in DB may be negative for expenses
            entry_caisse = float(caisse or 0.0)
            entry_banque = float(banque or 0.0)

            # Update cumulative balances: caisse sum uses signed entry_caisse
            solde_caisse += entry_caisse
            solde_banque += entry_banque  # bank balance tracked separately, but DOES NOT affect solde_caisse

            # For display: Montant Recettes / Montant Dépenses must be positive values (no minus sign)
            if typ == "Recette":
                mont_rec = mont
                mont_dep = ""
            else:
                mont_rec = ""
                mont_dep = mont

            tag = 'odd' if odd else 'even'
            typ_tag = 'recette' if typ=='Recette' else 'depense'

            vals = (
                eid,
                d_disp,
                num if typ=="Recette" else "",
                num if typ=="Dépense" else "",
                lib,
                ref,
                fmt_amount(mont_rec) if mont_rec!="" else "",
                fmt_amount(mont_dep) if mont_dep!="" else "",
                fmt_amount(solde_caisse),             # SOLDES: running caisse only (initial + Σcaisse)
                fmt_amount(solde_caisse - solde_banque),  # CAISSE: Soldes - Banque ← NOUVELLE FORMULE
                fmt_amount(abs(entry_banque)) if entry_banque != 0.0 else ""  # BANQUE: entry amount (positive display)
            )
            self.tree.insert("", "end", values=vals, tags=(tag, typ_tag))
            odd = not odd

        # totals displayed at bottom: include Solde courant (solde_caisse), totals of caisse/bank and recettes/depenses and reste
        # total_caisse_effect = initial_caisse + sum of signed caisse entries -> equals solde_caisse
        total_caisse_effect = solde_caisse
        total_banque_effect = solde_banque
        reste = total_recettes - total_depenses

        self.var_totals.set(
            f"Solde courant: {fmt_amount(total_caisse_effect)}    Caisse: {fmt_amount(total_caisse_effect - total_banque_effect)}    Banque: {fmt_amount(total_banque_effect)}    "
            f"Recettes: {fmt_amount(total_recettes)}    Dépenses: {fmt_amount(total_depenses)}    Reste: {fmt_amount(reste)}"
        )
        self.status.set("Affichage mis à jour")

    def export_csv(self):
        path = filedialog.asksaveasfilename(defaultextension=".csv", filetypes=[("CSV","*.csv")])
        if not path:
            return
        rows = self.db.list_all(order_by='date, id')
        try:
            with open(path, "w", newline='', encoding='utf-8') as f:
                w = csv.writer(f)
                w.writerow(["id","date","numero","libelle","reference","type","montant","caisse","banque"])
                for r in rows:
                    w.writerow(list(r))
            messagebox.showinfo("OK", f"Export CSV réalisé :\n{path}")
            self.status.set(f"Export CSV: {os.path.basename(path)}")
        except Exception as e:
            messagebox.showerror("Erreur", f"Impossible d'exporter CSV:\n{e}")

    def export_excel(self):
        if not HAVE_OPENPYXL:
            messagebox.showwarning("Manque dépendance", "openpyxl n'est pas installé.\nInstallez : pip install openpyxl")
            return
        path = filedialog.asksaveasfilename(defaultextension=".xlsx", filetypes=[("Excel","*.xlsx")],
                                            initialfile=f"Bilan_{self.var_month.get()}_{self.var_year.get()}.xlsx")
        if not path:
            return
        try:
            wb = openpyxl.Workbook()
            ws = wb.active
            ws.title = "Bilan"

            # Title
            title = self._title_text().replace("📘  ", "")
            ws.merge_cells("A1:K1")
            c = ws["A1"]; c.value = title; c.font = Font(size=16, bold=True); c.alignment = Alignment(horizontal="center", vertical="center")

            # Header: mimic excel example with merged cells
            # First two header rows
            # Set column widths
            widths = [12,10,10,40,25,14,14,12,12,12,12]
            for i,w in enumerate(widths, start=1):
                ws.column_dimensions[get_column_letter(i)].width = w

            # Merge cells for top header layout
            ws.merge_cells("A2:A3")  # Dates
            ws.merge_cells("B2:C2")  # Numéros (two subcols)
            ws.merge_cells("D2:D3")  # Libellés
            ws.merge_cells("E2:E3")  # Références
            ws.merge_cells("F2:G2")  # Montant (two subcols)
            ws.merge_cells("H2:H3")  # Soldes
            ws.merge_cells("I2:J2")  # Ventilation (two subcols)
            # Fill header values
            ws["A2"] = "Dates"
            ws["B2"] = "Numéros"
            ws["B3"] = "Recettes"
            ws["C3"] = "Dépenses"
            ws["D2"] = "LIBELLÉS"
            ws["E2"] = "Références des pièces justificatives"
            ws["F2"] = "Montant"
            ws["F3"] = "Recettes"
            ws["G3"] = "Dépenses"
            ws["H2"] = "Soldes"
            ws["I2"] = "Ventilation"
            ws["I3"] = "Caisse"
            ws["J3"] = "Banque"

            header_fill = PatternFill(start_color="FFD700", end_color="FFD700", fill_type="solid")
            thin = Border(left=Side(style="thin"), right=Side(style="thin"), top=Side(style="thin"), bottom=Side(style="thin"))
            # style for header rows
            for row in ws.iter_rows(min_row=2, max_row=3, min_col=1, max_col=10):
                for cell in row:
                    cell.fill = header_fill
                    cell.font = Font(bold=True)
                    cell.alignment = Alignment(horizontal="center", vertical="center")
                    cell.border = thin

            # gather rows for same month/year
            y = int(self.var_year.get()) if self.var_year.get().isdigit() else self.cur_year
            m = ["Janvier","Février","Mars","Avril","Mai","Juin","Juillet","Août","Septembre","Octobre","Novembre","Décembre"].index(self.var_month.get()) + 1
            date_from = date(y,m,1).isoformat()
            if m==12:
                date_to = date(y+1,1,1) - timedelta(days=1)
            else:
                date_to = date(y,m+1,1) - timedelta(days=1)
            date_to_iso = date_to.isoformat()
            rows = self.db.list_range(date_from=date_from, date_to=date_to_iso, order_by='date, id')

            # initial
            r_idx = 4
            solde_caisse = self.initial_caisse
            solde_banque = self.initial_banque
            # IMPORTANT: Soldes column must reflect caisse-only solde (initial_caisse)
            ws.cell(row=r_idx, column=1, value="--")
            ws.cell(row=r_idx, column=4, value="Report: Solde initial")
            ws.cell(row=r_idx, column=8, value=solde_caisse)   # Soldes = initial_caisse
            ws.cell(row=r_idx, column=9, value=solde_caisse - solde_banque)  # CAISSE: Soldes - Banque ← NOUVELLE FORMULE
            ws.cell(row=r_idx, column=10, value=self.initial_banque) # Banque initiale (display)
            # numeric formats
            ws.cell(row=r_idx, column=8).number_format = excel_num_format(solde_caisse) or '#,##0'
            ws.cell(row=r_idx, column=9).number_format = excel_num_format(solde_caisse - solde_banque) or '#,##0'
            ws.cell(row=r_idx, column=10).number_format = excel_num_format(self.initial_banque) or '#,##0'
            r_idx += 1

            total_recettes = 0.0
            total_depenses = 0.0

            for rec in rows:
                eid, d_iso, num, lib, ref, typ, mont, caisse, banque = rec
                d_disp = datetime.fromisoformat(d_iso).date().strftime("%d/%m/%Y")

                if typ == "Recette":
                    total_recettes += float(mont or 0.0)
                else:
                    total_depenses += float(mont or 0.0)

                entry_caisse = float(caisse or 0.0)
                entry_banque = float(banque or 0.0)

                # update running caisse solde (caisse entries MAY be negative for expenses)
                solde_caisse += entry_caisse
                solde_banque += entry_banque

                # write row (montants displayed positive in Recette/Dépense columns)
                ws.cell(row=r_idx, column=1, value=d_disp)
                ws.cell(row=r_idx, column=2, value=(num if typ=="Recette" else ""))
                ws.cell(row=r_idx, column=3, value=(num if typ=="Dépense" else ""))
                ws.cell(row=r_idx, column=4, value=lib)
                ws.cell(row=r_idx, column=5, value=ref)
                ws.cell(row=r_idx, column=6, value=(mont if typ=="Recette" else None))
                ws.cell(row=r_idx, column=7, value=(mont if typ=="Dépense" else None))
                ws.cell(row=r_idx, column=8, value=solde_caisse)  # Soldes = running caisse
                # CORRECTION EXPORT: La colonne Caisse doit afficher Soldes - Banque
                ws.cell(row=r_idx, column=9, value=solde_caisse - solde_banque)  # CAISSE: Soldes - Banque ← NOUVELLE FORMULE
                ws.cell(row=r_idx, column=10, value=abs(entry_banque) if entry_banque != 0.0 else 0.0)

                # apply number formats
                for col_idx, val in ((6, mont if typ=="Recette" else None),
                                     (7, mont if typ=="Dépense" else None),
                                     (8, solde_caisse),
                                     (9, solde_caisse - solde_banque),  # CORRIGÉ: Soldes - Banque
                                     (10, abs(entry_banque) if entry_banque!=0.0 else 0.0)):
                    cell = ws.cell(row=r_idx, column=col_idx)
                    nf = excel_num_format(val)
                    if nf:
                        cell.number_format = nf

                r_idx += 1

            # After rows, write a totals summary row (fixed values)
            # leave one empty row
            r_idx += 0
            # summary header
            ws.cell(row=r_idx, column=4, value="TOTALS")
            ws.cell(row=r_idx, column=6, value=total_recettes)
            ws.cell(row=r_idx, column=7, value=total_depenses)
            ws.cell(row=r_idx, column=8, value=solde_caisse)  # final caisse solde
            ws.cell(row=r_idx, column=9, value="")  # optional
            ws.cell(row=r_idx, column=10, value=solde_banque) # final banque

            # format totals row
            for col in (6,7,8,10):
                cell = ws.cell(row=r_idx, column=col)
                nf = excel_num_format(cell.value)
                if nf:
                    cell.number_format = nf
                cell.font = Font(bold=True)
                cell.border = thin
                cell.alignment = Alignment(horizontal="right")

            # apply thin border to used area
            for row in ws.iter_rows(min_row=2, max_row=r_idx, min_col=1, max_col=10):
                for cell in row:
                    if cell.value is None:
                        continue
                    if cell.border is None:
                        cell.border = thin

            wb.save(path)
            messagebox.showinfo("OK", f"Export Excel réalisé :\n{path}")
            self.status.set(f"Export Excel: {os.path.basename(path)}")
        except Exception as e:
            messagebox.showerror("Erreur", f"Impossible d'exporter Excel:\n{e}")

    def backup_db(self):
        path = filedialog.asksaveasfilename(defaultextension=".db", filetypes=[("SQLite DB","*.db")])
        if not path: return
        try:
            self.db.conn.commit(); self.db.conn.close()
            import shutil
            shutil.copyfile(DB, path)
            # reopen
            self.db.conn = sqlite3.connect(DB)
            messagebox.showinfo("Backup", f"Backup créé :\n{path}")
            self.status.set("Backup DB créé")
        except Exception as e:
            messagebox.showerror("Erreur", f"Backup impossible:\n{e}")

    # Parameters window
    def open_params(self):
        dlg = tk.Toplevel(self)
        dlg.title("Paramètres")
        dlg.configure(bg=self.bg)
        dlg.geometry("420x260")
        tk.Label(dlg, text="Couleurs (choisissez puis 'Appliquer')", bg=self.bg, fg=self.fg, font=("Segoe UI",10,"bold")).pack(pady=6)

        frm = tk.Frame(dlg, bg=self.bg)
        frm.pack(fill=tk.BOTH, expand=True, padx=10, pady=6)

        # main bg
        tk.Label(frm, text="Couleur interface principale :", bg=self.bg, fg=self.fg).grid(row=0,column=0, sticky="w", pady=6)
        btn_main = tk.Button(frm, text="Choisir", command=lambda: self.choose_color('main_bg'), bg=self.params.get("main_bg"))
        btn_main.grid(row=0, column=1, padx=8)

        tk.Label(frm, text="Couleur lignes Recette :", bg=self.bg, fg=self.fg).grid(row=1,column=0, sticky="w", pady=6)
        btn_rec = tk.Button(frm, text="Choisir", command=lambda: self.choose_color('recette_color'), bg=self.params.get("recette_color"))
        btn_rec.grid(row=1, column=1, padx=8)

        tk.Label(frm, text="Couleur lignes Dépense :", bg=self.bg, fg=self.fg).grid(row=2,column=0, sticky="w", pady=6)
        btn_dep = tk.Button(frm, text="Choisir", command=lambda: self.choose_color('depense_color'), bg=self.params.get("depense_color"))
        btn_dep.grid(row=2, column=1, padx=8)

        tk.Label(frm, text="Couleur boutons (primaire) :", bg=self.bg, fg=self.fg).grid(row=3,column=0, sticky="w", pady=6)
        btn_b = tk.Button(frm, text="Choisir", command=lambda: self.choose_color('btn_blue'), bg=self.params.get("btn_blue"))
        btn_b.grid(row=3, column=1, padx=8)

        tk.Label(frm, text="Couleur boutons (warning) :", bg=self.bg, fg=self.fg).grid(row=4,column=0, sticky="w", pady=6)
        btn_y = tk.Button(frm, text="Choisir", command=lambda: self.choose_color('btn_yellow'), bg=self.params.get("btn_yellow"))
        btn_y.grid(row=4, column=1, padx=8)

        # apply + close
        bfrm = tk.Frame(dlg, bg=self.bg)
        bfrm.pack(fill=tk.X, pady=8)
        tk.Button(bfrm, text="Appliquer et enregistrer", bg=self.btn_yellow, fg="black", command=lambda:[self._apply_params_to_ui(), save_params(self.params), dlg.destroy()]).pack(side=tk.LEFT, padx=8)
        tk.Button(bfrm, text="Fermer", command=dlg.destroy).pack(side=tk.RIGHT, padx=8)

    def choose_color(self, key):
        res = colorchooser.askcolor()
        if not res:
            return
        col = res[1]
        if not col:
            return
        self.params[key] = col
        # save immediately
        save_params(self.params)
        # apply
        self._apply_params_to_ui()

    def _apply_params_to_ui(self):
        # update colors from params
        self.bg = self.params.get("main_bg", self.bg)
        self.panel = self.params.get("panel", self.panel)
        self.alt = self.params.get("alt", self.alt)
        self.fg = self.params.get("fg", self.fg)
        self.btn_blue = self.params.get("btn_blue", self.btn_blue)
        self.btn_yellow = self.params.get("btn_yellow", self.btn_yellow)
        self.btn_red = self.params.get("btn_red", self.btn_red)
        self.recette_color = self.params.get("recette_color", self.recette_color)
        self.depense_color = self.params.get("depense_color", self.depense_color)

        # style updates for Treeview and tags
        try:
            self.style.configure("Treeview", background=self.panel, fieldbackground=self.panel, foreground=self.fg)
        except:
            pass
        try:
            self.tree.tag_configure('odd', background=self.panel, foreground=self.fg)
            self.tree.tag_configure('even', background=self.alt, foreground=self.fg)
            self.tree.tag_configure('recette', foreground=self.recette_color)
            self.tree.tag_configure('depense', foreground=self.depense_color)
        except:
            pass

        # update main bg and title
        try:
            self.configure(bg=self.bg)
            self.title_lbl.config(bg=self.bg, fg=self.fg)
        except:
            pass

        # bottom totals label
        try:
            # label is child of bottom
            # find it and update fg/bg
            for w in self.winfo_children():
                try:
                    w.configure(bg=self.bg)
                except:
                    pass
        except:
            pass

        # refresh view so tags take effect immediately
        self.refresh()

# Edit dialog
class EditDialog(tk.Toplevel):
    def __init__(self, parent:App, row, db:LedgerDB, on_saved=None):
        super().__init__(parent)
        self.parent = parent; self.db = db; self.on_saved = on_saved
        self.title("Modifier écriture")
        self.configure(bg=parent.bg)
        eid, d_iso, num, lib, ref, typ, mont, caisse, banque = row
        self.eid = eid
        tk.Label(self, text="Date (jj/mm/aaaa)", bg=parent.bg, fg=parent.fg).grid(row=0,column=0)
        self.var_date = tk.StringVar(value=datetime.fromisoformat(d_iso).date().strftime("%d/%m/%Y"))
        ttk.Entry(self, textvariable=self.var_date).grid(row=0,column=1)
        tk.Label(self, text="Numéro", bg=parent.bg, fg=parent.fg).grid(row=1,column=0)
        self.var_num = tk.StringVar(value=num); ttk.Entry(self, textvariable=self.var_num).grid(row=1,column=1)
        tk.Label(self, text="Libellé", bg=parent.bg, fg=parent.fg).grid(row=2,column=0)
        self.var_lib = tk.StringVar(value=lib); ttk.Entry(self, textvariable=self.var_lib, width=40).grid(row=2,column=1)
        tk.Label(self, text="Réf", bg=parent.bg, fg=parent.fg).grid(row=3,column=0)
        self.var_ref = tk.StringVar(value=ref); ttk.Entry(self, textvariable=self.var_ref).grid(row=3,column=1)
        tk.Label(self, text="Type", bg=parent.bg, fg=parent.fg).grid(row=4,column=0)
        self.var_type = tk.StringVar(value=typ); ttk.Combobox(self, textvariable=self.var_type, values=["Recette","Dépense"], state="readonly").grid(row=4,column=1)
        tk.Label(self, text="Montant", bg=parent.bg, fg=parent.fg).grid(row=5,column=0)
        self.var_mont = tk.StringVar(value=f"{mont:.2f}"); ttk.Entry(self, textvariable=self.var_mont).grid(row=5,column=1)
        tk.Label(self, text="Caisse", bg=parent.bg, fg=parent.fg).grid(row=6,column=0)
        self.var_caisse = tk.StringVar(value=f"{caisse:.2f}"); ttk.Entry(self, textvariable=self.var_caisse).grid(row=6,column=1)
        tk.Label(self, text="Banque", bg=parent.bg, fg=parent.fg).grid(row=7,column=0)
        self.var_banque = tk.StringVar(value=f"{banque:.2f}"); ttk.Entry(self, textvariable=self.var_banque).grid(row=7,column=1)
        tk.Button(self, text="Enregistrer", bg=parent.btn_yellow, fg="black", command=self.save).grid(row=8,column=0, pady=8)
        tk.Button(self, text="Annuler", bg=parent.btn_red, fg="white", command=self.destroy).grid(row=8,column=1, pady=8)

    def save(self):
        try:
            mont = float(self.var_mont.get()); caisse = float(self.var_caisse.get()); banque = float(self.var_banque.get())
        except:
            messagebox.showerror("Erreur", "Valeurs numériques invalides"); return
        try:
            date_iso = datetime.strptime(self.var_date.get().strip(), "%d/%m/%Y").date().isoformat()
        except:
            messagebox.showerror("Erreur", "Date invalide (jj/mm/aaaa)"); return
        cur = self.db.conn.cursor()
        cur.execute("UPDATE entries SET date=?, numero=?, libelle=?, reference=?, type_op=?, montant=?, caisse=?, banque=? WHERE id=?",
                    (date_iso, self.var_num.get(), self.var_lib.get(), self.var_ref.get(), self.var_type.get(), mont, caisse, banque, self.eid))
        self.db.conn.commit()
        messagebox.showinfo("OK", "Écriture mise à jour")
        if callable(self.on_saved): self.on_saved()
        self.destroy()

# run
if __name__ == '__main__':
    if not HAVE_TKCAL:
        print("Info: tkcalendar n'est pas installé. Installer pour un calendrier amélioré: pip install tkcalendar")
    if not HAVE_OPENPYXL:
        print("Info: openpyxl n'est pas installé. Installer pour exporter Excel: pip install openpyxl")
    app = App()
    app.mainloop()