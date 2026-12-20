import React, { useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Button } from "../Components/ui";
import { Form } from "../Components/ui";
import { useGame } from "../Contexts";
import { useAuth } from "../Auth";
import { Client, ICharacterType } from "../Api";
import {
  AbilityScoresForm,
  CharacterBioForm,
  CharacterStatsForm,
} from "../Components/Characters";
import { useError } from "../Errors";

const alignments = ["LG", "NG", "CG", "LN", "TN", "CN", "LE", "NE", "CE", "UN"];
// The sheet sends "Chaotic Good"; the form and server use "CG".
const alignmentCodes: Record<string, string> = {
  "Lawful Good": "LG",
  "Neutral Good": "NG",
  "Chaotic Good": "CG",
  "Lawful Neutral": "LN",
  Neutral: "TN",
  "Chaotic Neutral": "CN",
  "Lawful Evil": "LE",
  "Neutral Evil": "NE",
  "Chaotic Evil": "CE",
  Unaligned: "UN",
};

const characterSchema = z.object({
  name: z.string().min(2, "Name must have at least 2 letters"),
  race: z.string().min(2, "Race must have at least 2 letters"),
  // A shipped class or one of the campaign's homebrew; the server checks.
  archetype: z.string().min(1, "Pick a class"),
  subclass: z.string().optional(),
  subrace: z.string().optional(),
  background: z.string().min(2, "Background must have at least 2 letters"),
  alignment: z
    .string()
    .refine((val) => alignments.includes(val), "Invalid alignment"),
  age: z.number().min(1, "Age must be greater than 0"),
  level: z.number().min(1, "Level must be greater than 0"),
  speed: z.number().min(0).max(120, "Speed must be between 0 and 120"),
  initiativeBonus: z
    .number()
    .max(20, "Initiative bonus cannot be greater than 20"),
  acBonus: z.number().max(20, "AC bonus cannot be greater than 20"),
  hpAdjustment: z.number().min(-500).max(500),
  proficiencies: z.array(z.string()),
  strength: z.number().min(1).max(30, "Strength must be between 1 and 30"),
  dexterity: z.number().min(1).max(30, "Dexterity must be between 1 and 30"),
  constitution: z
    .number()
    .min(1)
    .max(30, "Constitution must be between 1 and 30"),
  intelligence: z
    .number()
    .min(1)
    .max(30, "Intelligence must be between 1 and 30"),
  wisdom: z.number().min(1).max(30, "Wisdom must be between 1 and 30"),
  charisma: z.number().min(1).max(30, "Charisma must be between 1 and 30"),
});

type CharacterFormData = z.infer<typeof characterSchema>;

const CharacterForm = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const auth = useAuth();
  const client = Client();
  const { game } = useGame();
  const errors = useError();
  const isEditMode = !!id;
  const [isLoading, setIsLoading] = React.useState(isEditMode);

  const form = useForm<CharacterFormData>({
    resolver: zodResolver(characterSchema),
    defaultValues: {
      name: "",
      race: "",
      archetype: "",
      subclass: "",
      subrace: "",
      background: "",
      alignment: "",
      age: 20,
      level: 1,
      speed: 30,
      initiativeBonus: 0,
      acBonus: 0,
      hpAdjustment: 0,
      proficiencies: [],
      strength: 10,
      dexterity: 10,
      constitution: 10,
      intelligence: 10,
      wisdom: 10,
      charisma: 10,
    },
  });

  // Load character data for editing
  useEffect(() => {
    if (isEditMode && id) {
      setIsLoading(true);
      const token = auth.getToken();
      client
        .get({ path: `/characters/${id}`, token })
        .then((response) => {
          const character = response.data;
          // Transform API format to form format
          form.reset({
            name: character.name || "",
            race: character.race || "",
            archetype: character.archetype || "",
            subclass: character.subclass || "",
            subrace: character.subrace || "",
            background: character.background || "",
            alignment:
              alignmentCodes[character.alignment] || character.alignment || "",
            age: character.age || 20,
            level: character.level || 1,
            // The bonuses, not the totals: the sheet adds Dex, armor and the
            // active loadout on top.
            speed: character.base_speed ?? character.speed ?? 30,
            initiativeBonus: character.initiative_bonus ?? 0,
            acBonus: character.ac_bonus ?? 0,
            hpAdjustment: character.hp_adjustment ?? 0,
            proficiencies: character.proficiencies || [],
            strength: character.strength?.value || 10,
            dexterity: character.dexterity?.value || 10,
            constitution: character.constitution?.value || 10,
            intelligence: character.intelligence?.value || 10,
            wisdom: character.wisdom?.value || 10,
            charisma: character.charisma?.value || 10,
          });
          setIsLoading(false);
        })
        .catch((error) => {
          errors.setError(error);
          setIsLoading(false);
        });
    } else {
      setIsLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, isEditMode]);

  const handleSubmit = (values: CharacterFormData) => {
    const { initiativeBonus, acBonus, hpAdjustment, ...rest } = values;
    const data = {
      game_id: game && game.id,
      ...rest,
      initiative_bonus: initiativeBonus,
      ac_bonus: acBonus,
      hp_adjustment: hpAdjustment,
    };

    if (isEditMode && id) {
      // Update existing character
      client
        .patch({
          path: `/characters/${id}`,
          payload: data,
          token: auth.getToken(),
        })
        .then(() => {
          navigate(`/characters/${id}`);
        })
        .catch((error) => {
          // Error toast is already shown by Client.tsx
          console.error("Failed to update character:", error);
        });
    } else {
      // Create new character
      client
        .post({ path: "/characters", payload: data, token: auth.getToken() })
        .then((data) => {
          navigate("/characters");
        })
        .catch((error) => {
          // Error toast is already shown by Client.tsx
          console.error("Failed to create character:", error);
        });
    }
  };

  if (isLoading) {
    return (
      <div className="mx-auto max-w-5xl space-y-8">
        <div className="flex items-center justify-center py-16">
          <div className="text-center space-y-4">
            <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary mx-auto"></div>
            <p className="text-muted-foreground">Loading character...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-4 sm:space-y-6 md:space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight mb-1 sm:mb-2 text-primary">
          {isEditMode ? "Edit Character" : "Create Character"}
        </h1>
        <p className="text-sm sm:text-base text-muted-foreground">
          {isEditMode
            ? "Update your character's information below"
            : "Fill out your character's information below"}
        </p>
      </div>
      <Form {...form}>
        <form
          onSubmit={form.handleSubmit(handleSubmit as any)}
          className="space-y-4 sm:space-y-6 md:space-y-8"
        >
          <div className="bg-card  rounded-xl border border-border shadow-lg p-4 sm:p-6">
            <h2 className="text-lg sm:text-xl font-bold mb-4 sm:mb-6 pb-2 border-b border-border text-primary">
              Character Bio
            </h2>
            <CharacterBioForm />
          </div>
          <div className="bg-card  rounded-xl border border-border shadow-lg p-4 sm:p-6">
            <h2 className="text-lg sm:text-xl font-bold mb-4 sm:mb-6 pb-2 border-b border-border text-primary">
              Stats & Proficiencies
            </h2>
            <CharacterStatsForm />
          </div>
          <div className="bg-card  rounded-xl border border-border shadow-lg p-4 sm:p-6">
            <h2 className="text-lg sm:text-xl font-bold mb-4 sm:mb-6 pb-2 border-b border-border text-primary">
              Ability Scores
            </h2>
            <AbilityScoresForm />
          </div>

          <div className="flex flex-col-reverse sm:flex-row justify-end gap-3 sm:gap-4 pt-4 border-t border-border">
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="w-full sm:w-auto border-border min-h-[44px]"
              onClick={() => navigate(id ? `/characters/${id}` : "/characters")}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="lg"
              className="w-full sm:w-auto bg-primary text-primary-foreground hover:bg-primary/90  min-h-[44px]"
            >
              {isEditMode ? "Update Character" : "Create Character"}
            </Button>
          </div>
        </form>
      </Form>
    </div>
  );
};

export default CharacterForm;
