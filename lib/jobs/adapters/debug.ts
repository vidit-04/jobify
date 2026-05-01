import { fetchJobsFromAdzuna } from "./adzuna";
import { fetchJobsFromJSearch } from "./jsearch";
import { fetchJobsFromGreenhouse } from "./greenhouse";

export async function debugAdapters(query: string, location?: string) {
  const [adzuna, jsearch, greenhouse] = await Promise.allSettled([
    fetchJobsFromAdzuna(query, location),
    fetchJobsFromJSearch(query, location),
    fetchJobsFromGreenhouse(query, location),
  ]);

  const result = {
    adzuna: adzuna.status === "fulfilled" ? adzuna.value.length : 0,
    jsearch: jsearch.status === "fulfilled" ? jsearch.value.length : 0,
    greenhouse: greenhouse.status === "fulfilled" ? greenhouse.value.length : 0,
    errors: {
      adzuna: adzuna.status === "rejected" ? String(adzuna.reason) : null,
      jsearch: jsearch.status === "rejected" ? String(jsearch.reason) : null,
      greenhouse: greenhouse.status === "rejected" ? String(greenhouse.reason) : null,
    },
  };

  console.log("ADAPTER_DEBUG", { query, location, ...result });
  return result;
}

