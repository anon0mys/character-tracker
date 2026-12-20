import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Printer } from "lucide-react";
import { Client, IFeature } from "../Api";
import { useAuth } from "../Auth";
import { useError } from "../Errors";
import { useCharacterData } from "../Hooks/useCharacterData";
import { useCampaignHoldings } from "../Components/Inventory";
import { PrintSheet, PrintOptions } from "../Components/Print";
import { Checkbox, Label } from "../Components/ui";
import { useUpLink } from "../Components/Shell/breadcrumbs";

const OPTIONS_KEY = "print-sheet-options";

const defaultOptions: PrintOptions = {
  current: true,
  spellText: false,
  featureText: true,
};

const loadOptions = (): PrintOptions => {
  try {
    return {
      ...defaultOptions,
      ...JSON.parse(localStorage.getItem(OPTIONS_KEY) || "{}"),
    };
  } catch {
    return defaultOptions;
  }
};

const OPTION_LABELS: {
  key: keyof PrintOptions;
  label: string;
  hint: string;
}[] = [
  {
    key: "current",
    label: "Fill in current HP, slots and uses",
    hint: "Off prints empty boxes to mark in pencil.",
  },
  {
    key: "featureText",
    label: "Feature descriptions",
    hint: "Off prints names only.",
  },
  {
    key: "spellText",
    label: "Spell descriptions",
    hint: "Adds each spell's full text.",
  },
];

const CharacterPrint = () => {
  const { id } = useParams();
  const { character, loaded } = useCharacterData(id);
  const { holdings } = useCampaignHoldings(character.game_id);
  const [features, setFeatures] = useState<IFeature[]>([]);
  const [options, setOptions] = useState<PrintOptions>(loadOptions);
  const auth = useAuth();
  const client = Client();
  const errors = useError();
  const goUp = useUpLink(`/characters/${id}`);

  useEffect(() => {
    if (!id) return;
    client
      .get({ path: `/characters/${id}/features`, token: auth.getToken() })
      .then((r) => setFeatures(r.data ?? []))
      .catch((e) => errors.setError(e));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // The browser's print dialog uses the page title as the PDF's file name.
  useEffect(() => {
    if (!character.name) return;
    const before = document.title;
    document.title = `${character.name} – character sheet`;
    return () => {
      document.title = before;
    };
  }, [character.name]);

  const setOption = (key: keyof PrintOptions, value: boolean) =>
    setOptions((prev) => {
      const next = { ...prev, [key]: value };
      localStorage.setItem(OPTIONS_KEY, JSON.stringify(next));
      return next;
    });

  if (!loaded) {
    return (
      <p className="py-10 text-center text-muted-foreground">
        Loading character…
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4 print:block">
      <div className="flex flex-col gap-3 print:hidden lg:flex-row lg:items-start">
        <div className="flex flex-col gap-1">
          <Link
            to={`/characters/${id}`}
            onClick={goUp}
            className="flex items-center gap-1 text-[13px] text-foreground-2 no-underline"
          >
            <ArrowLeft className="h-4 w-4" />
            {character.name}
          </Link>
          <h1 className="font-display text-[26px] font-semibold leading-tight">
            Print sheet
          </h1>
        </div>

        <div className="flex flex-col gap-2 rounded-xl border border-border bg-card p-3 lg:ml-auto">
          {OPTION_LABELS.map(({ key, label, hint }) => (
            <div key={key} className="flex items-start gap-2">
              <Checkbox
                id={`print-${key}`}
                checked={options[key]}
                onCheckedChange={(v) => setOption(key, v === true)}
                className="mt-[2px]"
              />
              <Label
                htmlFor={`print-${key}`}
                className="flex flex-col gap-[1px]"
              >
                <span className="text-[13px] font-medium">{label}</span>
                <span className="text-[11.5px] font-normal text-muted-foreground">
                  {hint}
                </span>
              </Label>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="flex min-h-[44px] items-center justify-center gap-2 rounded-[10px] bg-primary px-5 text-sm font-semibold text-primary-foreground"
        >
          <Printer className="h-4 w-4" />
          Print
        </button>
      </div>

      {/* The preview is the printout: a sheet of paper on screen (shrunk to
          fit narrow screens), the page itself when printed. */}
      <div className="pb-8 [zoom:0.44] sm:[zoom:0.74] md:[zoom:0.9] lg:[zoom:1] print:p-0 print:[zoom:1]">
        <div className="print-paper mx-auto w-[8.5in] rounded-sm p-[0.45in] shadow-lg print:w-auto print:rounded-none print:p-0 print:shadow-none">
          <PrintSheet
            character={character}
            features={features}
            holdings={holdings}
            options={options}
          />
        </div>
      </div>
    </div>
  );
};

export default CharacterPrint;
