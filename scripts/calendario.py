"""Giorni di chiusura delle Borse usate dal sito: New York (NYSE/Nasdaq) e Milano (Euronext Milan).

Serve agli script serali per non creare punti dello storico nei giorni di festa e al controllo dei dati per sapere
quale seduta aspettarsi. Da aggiornare una volta l'anno con i calendari ufficiali delle due Borse.
"""
from datetime import date, timedelta

NYSE = {
    # 2025
    '2025-01-01', '2025-01-09', '2025-01-20', '2025-02-17', '2025-04-18', '2025-05-26', '2025-06-19', '2025-07-04',
    '2025-09-01', '2025-11-27', '2025-12-25',
    # 2026
    '2026-01-01', '2026-01-19', '2026-02-16', '2026-04-03', '2026-05-25', '2026-06-19', '2026-07-03', '2026-09-07',
    '2026-11-26', '2026-12-25',
    # 2027
    '2027-01-01', '2027-01-18', '2027-02-15', '2027-03-26', '2027-05-31', '2027-06-18', '2027-07-05', '2027-09-06',
    '2027-11-25', '2027-12-24',
}
MILANO = {
    # 2025
    '2025-01-01', '2025-04-18', '2025-04-21', '2025-05-01', '2025-08-15', '2025-12-24', '2025-12-25', '2025-12-26',
    '2025-12-31',
    # 2026
    '2026-01-01', '2026-04-03', '2026-04-06', '2026-05-01', '2026-12-24', '2026-12-25', '2026-12-31',
    # 2027
    '2027-01-01', '2027-03-26', '2027-03-29', '2027-12-24', '2027-12-31',
}


def aperta(g: date, borsa: str = 'una') -> bool:
    """True se quel giorno c'è seduta. borsa: 'nyse', 'milano' oppure 'una' (almeno una delle due)."""
    if g.weekday() >= 5:
        return False
    s = g.isoformat()
    ny, mi = s not in NYSE, s not in MILANO
    return {'nyse': ny, 'milano': mi}.get(borsa, ny or mi)


def seduta_precedente(g: date, borsa: str = 'una') -> date:
    """L'ultima seduta fino a quel giorno compreso."""
    while not aperta(g, borsa):
        g -= timedelta(days=1)
    return g
