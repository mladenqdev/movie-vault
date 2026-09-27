export interface Rating {
  Source: string;
  Value: string;
}
export interface Videos {
  results?: Array<{
    iso_639_1?: string;
    iso_3166_1?: string;
    name?: string;
    key?: string;
    site?: string;
    size?: number;
    type?: string;
    official?: boolean;
    published_at?: string;
    id?: string;
  }>;
}

export interface Credits {
  cast?: Array<{
    id?: number;
    name?: string;
    original_name?: string;
    character?: string;
    order?: number;
    profile_path?: string | null;
    [key: string]: unknown; // catch-all
  }>;
  crew?: Array<{
    id?: number;
    name?: string;
    original_name?: string;
    department?: string;
    job?: string;
    profile_path?: string | null;
    [key: string]: unknown; // catch-all
  }>;
}

export interface MediaDetail {
  // Common fields
  id: number | string;
  tmdbId: string;
  watchlistItemId?: string;
  adult?: boolean;
  backdrop_path?: string;
  poster_path?: string;
  media_type: "movie" | "tv";
  overview?: string;
  plot?: string;
  homepage?: string;
  rated?: string;
  genres?: Array<string>;
  cast?: string;
  writer?: string;
  countries?: Array<string>;
  popularity?: number;
  vote_average?: number;
  vote_count?: number;
  production_companies?: Array<{
    id: number;
    logo_path?: string | null;
    name?: string;
    origin_country?: string;
  }>;
  production_countries?: Array<{
    iso_3166_1?: string;
    name?: string;
  }>;
  spoken_languages?: Array<{
    english_name?: string;
    iso_639_1?: string;
    name?: string;
  }>;
  status?: string;
  tagline?: string;
  videos?: Videos;
  credits?: Credits;
  external_ids?: {
    imdb_id?: string;
    [key: string]: unknown;
  };

  // For Movies
  title?: string;
  original_title?: string;
  release_date?: string;
  imdb_id?: string;
  revenue?: number;
  budget?: number;
  runtime?: number;
  year?: string;
  released?: string;
  director?: string;

  // For TV Shows
  name?: string;
  original_name?: string;
  first_air_date?: string;
  last_air_date?: string;
  number_of_episodes?: number;
  number_of_seasons?: number;
  seasons?: Array<{
    season_number: number;
    episode_count: number;
    name?: string;
  }>;
  in_production?: boolean;
  created_by?: Array<{
    id: number;
    credit_id: string;
    gender: number | null;
    name: string;
    original_name: string;
    profile_path: string | null;
  }>;

  ratings?: Rating[];
}
