"""
Like add_static_wordforms, but uses the FST directly instead.
First addition of new code in 2025.
"""

import importlib
from collections import defaultdict

from django.core.management.base import BaseCommand
import hfst
import json
from django.db.models import Q
from .local_conf import LLL1

oahpa_module = importlib.import_module(LLL1 + "_oahpa")
"""
Form = oahpa_module.drill.models.Form
Word = oahpa_module.drill.models.Word
Tag = oahpa_module.drill.models.Tag
"""
from crk_oahpa.drill.models import *
from crk_oahpa.drill.game import BareGame
from crk_oahpa.drill.qagame import QAGame


class Command(BaseCommand):
    args = "--tagelement"
    help = """
    Strips tags of an element and then merges them all.
    """

    def add_arguments(self, parser):
        pass

    def handle(self, *args, **options):
        entries = set()
        for word in Word.objects.filter(~(Q(language='fra') | Q(language='eng'))):
            entries.add(word.lemma)
        answers = []
        for wt in WordTranslation.objects.filter(~(Q(language='fra') | Q(language='eng'))):
            entries.add(wt.lemma)
            for answer in wt.word_answers:
                entries.add(answer)
        for form in Form.objects.all():
            entries.add(form.fullform)

        # replacement_names = {q.identifier for q in QElement.objects.all()}

        for q in Question.objects.filter(~(Q(qid__startswith="tr"))):
            has_replacement = False
            candidates = [""]
            replacement_names = {qe.identifier: qe for qe in q.qelement_set.all()}
            print(f"Processing {q.string}...")
            for word in q.string.split():
                if word in replacement_names:
                    extra_words = [replacement.word for replacement in replacement_names[word].wordqelement_set.all()]
                    extra_forms = [form for form in Form.objects.filter(word__in=extra_words, tag__in=replacement_names[word].tags.all())]
                    if extra_forms:
                        candidates = [
                            candidate+" "+extra.fullform for candidate in candidates for extra in extra_forms if extra
                        ]
                else:
                    candidates = [candidate+" "+word for candidate in candidates]
            entries.update(candidate.strip() for candidate in candidates)
        with(open('nehiyawetan_entries.txt','w') as f):
            f.writelines(entry+"\n" for entry in sorted(entries))
        print(f"Written {len(entries)} entries.")