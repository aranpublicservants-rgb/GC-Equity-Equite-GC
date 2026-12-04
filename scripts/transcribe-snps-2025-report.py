"""Transcribe the 2025 Staffing and Non-Partisanship Survey report tables used by the group hubs.

The values below were copied from data/psc/staffing-non-partisanship-survey-2025-en.pdf
(PSC, published March 9, 2026). This script checks every row against the text of the PDF
(pdftotext -layout) before writing data/psc/snps-2025-report-tables.json.
"""
import json
import pathlib
import re
import subprocess

ROOT = pathlib.Path(__file__).resolve().parent.parent
PDF = ROOT / 'data/psc/staffing-non-partisanship-survey-2025-en.pdf'

ROWS = [
    # id, English label in the report, French label
    ('all', 'All employees', 'Ensemble des employés'),
    ('women', 'Women', 'Femmes'), ('men', 'Men', 'Hommes'), ('anothergender', 'Another gender', 'Autre genre'),
    ('vm', 'Members of visible minorities', 'Membres de minorités visibles'),
    ('notvm', 'Not members of visible minorities', 'Non-membres de minorités visibles'),
    ('ind', 'Indigenous Peoples', 'Autochtones'), ('nonind', 'Non-Indigenous Peoples', 'Non-Autochtones'),
    ('pwd', 'Persons with disabilities', 'Personnes en situation de handicap'),
    ('nopwd', 'Persons without disabilities', 'Personnes sans handicap'),
    ('lesbian', 'Lesbian', 'Lesbiennes'), ('gay', 'Gay', 'Gais'), ('bisexual', 'Bisexual', 'Bisexuels'),
    ('asexual', 'Asexual', 'Asexuels'), ('pansexual', 'Pansexual', 'Pansexuels'), ('hetero', 'Heterosexual', 'Hétérosexuels'),
    ('cis', 'Cisgender', 'Cisgenres'), ('twospirit', 'Two-spirit', 'Bispirituels'), ('trans', 'Transgender', 'Transgenres'),
    ('queer', 'Queer', 'Queers'), ('questioning', 'Questioning', 'En questionnement'), ('intersex', 'Intersex', 'Intersexes'),
    ('nonbinary', 'Gender non-binary', 'Genre non binaire'),
]
LABEL = {r[0]: (r[1], r[2]) for r in ROWS}

TABLES = {
    't5': {'title_en': 'Table 5: Share of employees agreeing with statements about merit in the staffing process, by employment equity group and equity-seeking groups',
           'title_fr': 'Tableau 5 : Proportion d’employés en accord avec des énoncés sur le mérite dans le processus de dotation, selon le groupe visé par l’équité en matière d’emploi et les groupes en quête d’équité',
           'cols': [('We hire people who can do the job', 'Nous embauchons des personnes qui peuvent faire le travail'),
                    ('Advertised job requirements reflect those of the position to be filled', 'Les exigences annoncées correspondent à celles du poste à pourvoir')],
           'rows': {'all': (83, 83), 'women': (85, 85), 'men': (83, 83), 'anothergender': (74, 69), 'vm': (82, 81), 'notvm': (84, 84),
                    'ind': (77, 77), 'nonind': (85, 84), 'pwd': (80, 79), 'nopwd': (85, 86), 'lesbian': (81, 82), 'gay': (83, 84),
                    'bisexual': (84, 84), 'asexual': (85, 78), 'pansexual': (83, 81), 'hetero': (85, 85), 'cis': (85, 85),
                    'twospirit': (75, 73), 'trans': (82, 81), 'queer': (84, 82), 'questioning': (79, 79), 'intersex': (73, 67), 'nonbinary': (81, 76)}},
    't8': {'title_en': 'Table 8: Share of employees agreeing with statements about fairness in the staffing process, by employment equity group and equity-seeking group',
           'title_fr': 'Tableau 8 : Proportion d’employés en accord avec des énoncés sur l’équité du processus de dotation, selon le groupe visé par l’équité en matière d’emploi et le groupe en quête d’équité',
           'cols': [('Process of selecting a person for a position is done fairly', 'Le processus de sélection pour un poste est équitable'),
                    ('Non-advertised appointments are done fairly', 'Les nominations non annoncées sont équitables')],
           'rows': {'all': (76, 71), 'women': (78, 72), 'men': (77, 72), 'anothergender': (65, 54), 'vm': (74, 66), 'notvm': (78, 73),
                    'ind': (68, 63), 'nonind': (78, 72), 'pwd': (71, 65), 'nopwd': (80, 74), 'lesbian': (75, 71), 'gay': (78, 72),
                    'bisexual': (78, 73), 'asexual': (74, 67), 'pansexual': (74, 69), 'hetero': (78, 73), 'cis': (79, 74),
                    'twospirit': (68, 60), 'trans': (79, 68), 'queer': (77, 71), 'questioning': (73, 67), 'intersex': (67, 60), 'nonbinary': (74, 63)}},
    't10': {'title_en': 'Table 10: Share of employees agreeing with statements about transparency in the staffing process, by employment equity group and equity-seeking group',
            'title_fr': 'Tableau 10 : Proportion d’employés en accord avec des énoncés sur la transparence du processus de dotation, selon le groupe visé par l’équité en matière d’emploi et le groupe en quête d’équité',
            'cols': [('Staffing activities are carried out in a transparent way', 'Les activités de dotation sont menées de façon transparente'),
                     ('Manager keeps me informed of staffing decisions involving my work unit', 'Mon gestionnaire me tient informé des décisions de dotation touchant mon unité de travail')],
            'rows': {'all': (70, 72), 'women': (71, 72), 'men': (72, 73), 'anothergender': (57, 61), 'vm': (68, 69), 'notvm': (72, 73),
                     'ind': (65, 66), 'nonind': (72, 73), 'pwd': (65, 67), 'nopwd': (74, 75), 'lesbian': (66, 71), 'gay': (71, 73),
                     'bisexual': (68, 71), 'asexual': (67, 68), 'pansexual': (65, 71), 'hetero': (72, 73), 'cis': (72, 74),
                     'twospirit': (63, 63), 'trans': (67, 70), 'queer': (65, 72), 'questioning': (63, 66), 'intersex': (60, 72), 'nonbinary': (64, 70)}},
    't16': {'title_en': 'Table 16: Share of employees reporting having faced biases or barriers in the staffing process, by employment equity group and equity-seeking group',
            'title_fr': 'Tableau 16 : Proportion d’employés ayant déclaré avoir fait face à des préjugés ou à des obstacles dans le processus de dotation, selon le groupe visé par l’équité en matière d’emploi et le groupe en quête d’équité',
            'cols': [('Yes', 'Oui'), ('No', 'Non'), ('Don’t know', 'Ne sais pas')],
            'rows': {'all': (15, 60, 26), 'women': (12, 63, 25), 'men': (16, 59, 25), 'anothergender': (28, 46, 26), 'vm': (18, 48, 33),
                     'notvm': (13, 65, 22), 'ind': (20, 53, 27), 'nonind': (14, 61, 25), 'pwd': (22, 50, 28), 'nopwd': (11, 66, 23),
                     'lesbian': (19, 58, 24), 'gay': (17, 58, 24), 'bisexual': (16, 59, 25), 'asexual': (18, 57, 26), 'pansexual': (19, 53, 28),
                     'hetero': (13, 63, 24), 'cis': (13, 63, 24), 'twospirit': (32, 40, 27), 'trans': (24, 48, 28), 'queer': (17, 54, 30),
                     'questioning': (24, 46, 31), 'intersex': (None, None, None), 'nonbinary': (24, 51, 25)}},
    't17': {'title_en': 'Table 17: Share of employees who perceived biases and barriers for each prohibited ground of discrimination, by employment equity group',
            'title_fr': 'Tableau 17 : Proportion d’employés ayant perçu des préjugés et des obstacles pour chaque motif de distinction illicite, selon le groupe visé par l’équité en matière d’emploi',
            'cols': [('Race', 'Race'), ('National or ethnic origin', 'Origine nationale ou ethnique'), ('Colour', 'Couleur'), ('Religion', 'Religion'),
                     ('Age', 'Âge'), ('Sex', 'Sexe'), ('Sexual orientation', 'Orientation sexuelle'), ('Gender identity or expression', 'Identité ou expression de genre'),
                     ('Marital status', 'État matrimonial'), ('Family status', 'Situation de famille'), ('Genetic characteristics', 'Caractéristiques génétiques'),
                     ('Disability', 'Déficience'), ('Conviction for an offence for which a pardon has been granted or a record suspension ordered', 'État de personne graciée ou dont le casier a été suspendu'),
                     ('Don’t know', 'Ne sais pas')],
            'rows': {'all': (31, 23, 19, 6, 20, 23, 6, 5, 4, 11, 3, 22, 0, 24), 'women': (21, 18, 11, 4, 22, 18, 2, 2, 5, 15, 2, 27, 0, 25),
                     'men': (41, 27, 25, 6, 19, 27, 9, 6, 3, 8, 4, 17, 0, 23), 'anothergender': (35, 22, 17, 11, 16, 33, 20, 30, 7, 10, 6, 42, 3, 14),
                     'vm': (49, 37, 31, 12, 22, 19, 4, 4, 5, 11, 3, 15, 0, 23), 'notvm': (21, 15, 12, 2, 19, 25, 7, 5, 4, 12, 3, 27, 0, 24),
                     'ind': (34, 23, 14, 4, 22, 27, 8, 5, 4, 12, 4, 22, 1, 24), 'nonind': (30, 22, 18, 6, 20, 21, 5, 4, 4, 11, 3, 23, 0, 24),
                     'pwd': (21, 15, 12, 3, 20, 19, 4, 4, 5, 13, 4, 46, 0, 18), 'nopwd': (40, 29, 23, 7, 21, 25, 7, 5, 4, 10, 1, 2, 0, 29)}},
    't18': {'title_en': 'Table 18: Share of respondents who perceived biases and barriers at different stages of advertised hiring processes, by employment equity group',
            'title_fr': 'Tableau 18 : Proportion de répondants ayant perçu des préjugés et des obstacles aux différentes étapes des processus de nomination annoncés, selon le groupe visé par l’équité en matière d’emploi',
            'cols': [('Job application', 'Candidature'), ('Automated screening', 'Présélection automatisée'), ('Organizational screening', 'Présélection organisationnelle'),
                     ('Written exam', 'Examen écrit'), ('Interviews', 'Entrevues'), ('Reference checks', 'Vérification des références'), ('Appointments', 'Nominations'),
                     ('Second language evaluation', 'Évaluation de langue seconde'), ('Security clearance', 'Cote de sécurité')],
            'rows': {'all': (33, 27, 38, 15, 35, 7, 30, 15, 2), 'women': (29, 22, 33, 17, 34, 7, 28, 15, 1), 'men': (35, 31, 42, 13, 34, 7, 31, 15, 2),
                     'anothergender': (57, 39, 38, 19, 46, 10, 32, 20, 4), 'vm': (33, 27, 40, 15, 41, 9, 33, 17, 4), 'notvm': (33, 27, 37, 15, 31, 7, 28, 14, 1),
                     'ind': (32, 27, 41, 14, 36, 8, 28, 16, 2), 'nonind': (32, 26, 37, 15, 35, 7, 30, 15, 2), 'pwd': (34, 29, 37, 19, 37, 9, 30, 17, 2),
                     'nopwd': (31, 25, 38, 12, 33, 6, 29, 13, 2)}},
}
PROFILES = {
    't32': {'title_en': 'Table 32: Respondent profile, by sexual orientation', 'title_fr': 'Tableau 32 : Profil des répondants, selon l’orientation sexuelle',
            'rows': [('Heterosexual', 'Hétérosexuel', 73), ('Bisexual', 'Bisexuel', 4), ('Gay', 'Gai', 2), ('Lesbian', 'Lesbienne', 1), ('Asexual', 'Asexuel', 1),
                     ('Pansexual', 'Pansexuel', 1), ('Another sexual orientation', 'Autre orientation sexuelle', 1), ('Prefer not to specify', 'Préfère ne pas préciser', 17)]},
    't33': {'title_en': 'Table 33: Respondent profile, by identity', 'title_fr': 'Tableau 33 : Profil des répondants, selon l’identité',
            'rows': [('Cisgender', 'Cisgenre', 72), ('Queer', 'Queer', 3), ('Questioning', 'En questionnement', 1), ('Non-binary', 'Non binaire', 1), ('Two-spirit', 'Bispirituel', 0),
                     ('Intersex', 'Intersexe', 0), ('Transgender', 'Transgenre', 0), ('Another identity', 'Autre identité', 3), ('Prefer not to say', 'Préfère ne pas répondre', 19)]},
    't39': {'title_en': 'Table 39: Respondent profile, by visible minority subgroups', 'title_fr': 'Tableau 39 : Profil des répondants, selon les sous-groupes de minorités visibles',
            'rows': [('Employees who are not members of visible minorities', 'Employés qui ne sont pas membres de minorités visibles', 75), ('Members of visible minorities', 'Membres de minorités visibles', 25),
                     ('South Asian', 'Sud-Asiatique', 5), ('Black', 'Noir', 5), ('Chinese', 'Chinois', 4), ('Arab', 'Arabe', 2), ('Latin American', 'Latino-Américain', 2),
                     ('Filipino', 'Philippin', 1), ('Southeast Asian', 'Asiatique du Sud-Est', 1), ('West Asian', 'Asiatique occidental', 1), ('Korean', 'Coréen', 1),
                     ('Japanese', 'Japonais', 0), ('Other groups', 'Autres groupes', 7)]},
}


def main():
    text = subprocess.run(['pdftotext', '-layout', str(PDF), '-'], capture_output=True, text=True, check=True).stdout
    flat = re.sub(r'\s+', ' ', text)
    for tid, t in TABLES.items():
        # Each row's numbers must appear, in order, after the row label within the table's text.
        start = flat.find(t['title_en'].split(':')[0] + ':')
        assert start >= 0, tid
        seg = flat[start:start + 12000]
        split = {'t17': 7, 't18': 5}.get(tid)
        checks = []
        for key, vals in t['rows'].items():
            if split:
                checks += [(key, vals[:split]), (key, vals[split:])]
            else:
                checks.append((key, vals))
        for key, vals in checks:
            label = LABEL[key][0]
            if all(v is None for v in vals):
                pat = re.escape(label) + r'\s+n/a\s+n/a'
            else:
                words = r'\s+'.join(re.escape(w) for w in label.split()[:3])
                nums = r'\D{0,60}?'.join(rf'(?<!\d){v}%' for v in vals)
                pat = words + r'.{0,80}?' + nums
            for k in (2, 1):
                if re.search(pat, seg) or not vals or vals[0] is None:
                    break
                wk = r'\s+'.join(re.escape(w) for w in label.split()[:k])
                pat = wk + r'.{0,80}?' + r'\D{0,60}?'.join(rf'(?<!\d){v}%' for v in vals)
            if not re.search(pat, seg):
                raise SystemExit(f'not found in PDF: {tid} {key} {vals}')
    for tid, t in PROFILES.items():
        start = flat.find(t['title_en'])
        assert start >= 0, tid
        seg = flat[start:start + 1500]
        for en, fr, v in t['rows']:
            words = r'\s+'.join(re.escape(w) for w in en.split()[:2])
            assert re.search(words + r'.{0,40}?' + rf'(?<!\d){v}%', seg), (tid, en, v)
    out = {'source_en': '2025 Staffing and Non-Partisanship Survey', 'source_fr': 'Sondage sur la dotation et l’impartialité politique de 2025',
           'publisher_en': 'Public Service Commission of Canada', 'publisher_fr': 'Commission de la fonction publique du Canada',
           'url_en': 'https://www.canada.ca/en/public-service-commission/services/publications/2025-staffing-non-partisanship-survey.html',
           'pdf_en': 'https://publications.gc.ca/collections/collection_2026/cfp-psc/SC1-11-2025-eng.pdf',
           'pdf_fr': 'https://publications.gc.ca/collections/collection_2026/cfp-psc/SC1-11-2025-fra.pdf',
           'local_pdf': 'data/psc/staffing-non-partisanship-survey-2025-en.pdf', 'published': '2026-03-09',
           'labels': {k: {'en': v[0], 'fr': v[1]} for k, v in LABEL.items()}, 'tables': TABLES, 'profiles': PROFILES}
    (ROOT / 'data/psc/snps-2025-report-tables.json').write_text(json.dumps(out, ensure_ascii=False, indent=1))
    print('all rows verified against the PDF text')


if __name__ == '__main__':
    main()
