const API_BASE = "https://pokeapi.co/api/v2";
const INITIAL_POKEMON_COUNT = 12;

const pokemonGrid = document.getElementById("pokemonGrid");
const favoritesGrid = document.getElementById("favoritesGrid");
const statusMessage = document.getElementById("statusMessage");
const favoritesNote = document.getElementById("favoritesNote");
const searchForm = document.getElementById("searchForm");
const searchInput = document.getElementById("searchInput");
const showAllButton = document.getElementById("showAllButton");
const modal = document.getElementById("pokemonModal");
const modalContent = document.getElementById("modalContent");
const menuButton = document.getElementById("menuButton");
const navLinks = document.getElementById("navLinks");

const typeColors = {
  normal: "#9099a1",
  fire: "#ff9d55",
  water: "#4d90d5",
  electric: "#f3d23b",
  grass: "#63bb5b",
  ice: "#74cec0",
  fighting: "#ce4069",
  poison: "#ab6ac8",
  ground: "#d97746",
  flying: "#8fa8dd",
  psychic: "#f97176",
  bug: "#91c12f",
  rock: "#c7b78b",
  ghost: "#5269ad",
  dragon: "#0a6dc4",
  dark: "#5a5366",
  steel: "#5a8ea2",
  fairy: "#ec8fe6"
};

let pokemonList = [];
let favorites = loadFavorites();
let displayedPokemon = [];
const pokemonCache = new Map();

function loadFavorites() {
  try {
    return JSON.parse(localStorage.getItem("pokemonFavorites")) || [];
  } catch {
    return [];
  }
}

function saveFavorites() {
  localStorage.setItem("pokemonFavorites", JSON.stringify(favorites));
}

function formatPokemonId(id) {
  return `#${String(id).padStart(3, "0")}`;
}

function getPokemonImage(pokemon) {
  return pokemon.sprites.other["official-artwork"].front_default ||
    pokemon.sprites.front_default ||
    "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/poke-ball.png";
}

function setStatus(message, isError = false) {
  statusMessage.textContent = message;
  statusMessage.classList.toggle("error", isError);
  statusMessage.classList.toggle("hidden", false);
}

function hideStatus() {
  statusMessage.classList.add("hidden");
}

function createTypeBadges(types) {
  return types.map(type => {
    const typeName = type.type.name;
    return `<span class="type-badge" style="--type-color:${typeColors[typeName] || "#3d7dca"}">${typeName}</span>`;
  }).join("");
}

function createPokemonCard(pokemon) {
  const isFavorite = favorites.includes(pokemon.id);
  const mainType = pokemon.types[0].type.name;
  const card = document.createElement("article");
  card.className = "pokemon-card";
  card.tabIndex = 0;
  card.dataset.id = pokemon.id;
  card.style.setProperty("--type-color", typeColors[mainType] || "#3d7dca");
  card.setAttribute("aria-label", `View details for ${pokemon.name}`);

  card.innerHTML = `
    <div class="card-top">
      <span class="pokemon-id">${formatPokemonId(pokemon.id)}</span>
      <button class="favorite-button ${isFavorite ? "active" : ""}" type="button"
        aria-label="${isFavorite ? "Remove" : "Add"} ${pokemon.name} ${isFavorite ? "from" : "to"} favorites"
        aria-pressed="${isFavorite}">
        ${isFavorite ? "♥" : "♡"}
      </button>
    </div>
    <img class="pokemon-image" src="${getPokemonImage(pokemon)}" alt="${pokemon.name}" loading="lazy">
    <h3 class="pokemon-name">${pokemon.name}</h3>
    <div class="type-list">${createTypeBadges(pokemon.types)}</div>
  `;

  card.addEventListener("click", event => {
    if (!event.target.closest(".favorite-button")) {
      openPokemonDetails(pokemon);
    }
  });

  card.addEventListener("keydown", event => {
    if ((event.key === "Enter" || event.key === " ") && !event.target.closest(".favorite-button")) {
      event.preventDefault();
      openPokemonDetails(pokemon);
    }
  });

  card.querySelector(".favorite-button").addEventListener("click", event => {
    event.stopPropagation();
    toggleFavorite(pokemon.id);
  });

  return card;
}

function renderPokemon(pokemonArray, grid = pokemonGrid) {
  grid.replaceChildren();
  pokemonArray.forEach(pokemon => grid.appendChild(createPokemonCard(pokemon)));
}

function renderFavorites() {
  const favoritePokemon = favorites
    .map(id => pokemonCache.get(id))
    .filter(Boolean);
  favoritesGrid.replaceChildren();

  if (favoritePokemon.length === 0) {
    favoritesNote.textContent = "No favorites yet. Tap a heart to save a Pokémon here.";
  } else {
    favoritesNote.textContent = `${favoritePokemon.length} favorite${favoritePokemon.length === 1 ? "" : "s"} saved.`;
    renderPokemon(favoritePokemon, favoritesGrid);
  }
}

function toggleFavorite(pokemonId) {
  if (favorites.includes(pokemonId)) {
    favorites = favorites.filter(id => id !== pokemonId);
  } else {
    favorites.push(pokemonId);
  }

  saveFavorites();
  renderPokemon(displayedPokemon, pokemonGrid);
  renderFavorites();
}

async function fetchPokemon(nameOrId) {
  const response = await fetch(`${API_BASE}/pokemon/${String(nameOrId).toLowerCase().trim()}`);
  if (!response.ok) {
    throw new Error("Pokémon not found");
  }
  return response.json();
}

async function loadInitialPokemon() {
  try {
    setStatus("Loading Pokémon...");
    const requests = Array.from({ length: INITIAL_POKEMON_COUNT }, (_, index) => fetchPokemon(index + 1));
    pokemonList = await Promise.all(requests);
    pokemonList.forEach(pokemon => pokemonCache.set(pokemon.id, pokemon));
    displayedPokemon = pokemonList;
    renderPokemon(displayedPokemon);

    const savedPokemon = await Promise.all(
      favorites
        .filter(id => !pokemonCache.has(id))
        .map(id => fetchPokemon(id))
    );
    savedPokemon.forEach(pokemon => pokemonCache.set(pokemon.id, pokemon));
    renderFavorites();
    hideStatus();
  } catch (error) {
    setStatus("Could not load Pokémon. Please check your internet connection and try again.", true);
  }
}

async function handleSearch(event) {
  event.preventDefault();
  const query = searchInput.value.trim();

  if (!query) {
    displayedPokemon = pokemonList;
    renderPokemon(displayedPokemon);
    hideStatus();
    return;
  }

  try {
    setStatus(`Searching for ${query}...`);
    const pokemon = await fetchPokemon(query);
    pokemonCache.set(pokemon.id, pokemon);
    displayedPokemon = [pokemon];
    renderPokemon(displayedPokemon);
    hideStatus();
  } catch {
    pokemonGrid.replaceChildren();
    setStatus(`No Pokémon found for "${query}". Try another name or Pokédex number.`, true);
  }
}

function openPokemonDetails(pokemon) {
  const mainType = pokemon.types[0].type.name;
  const statNames = {
    hp: "HP",
    attack: "Attack",
    defense: "Defense",
    speed: "Speed"
  };
  const stats = pokemon.stats.filter(stat => statNames[stat.stat.name]);

  modalContent.innerHTML = `
    <div class="detail-hero" style="--detail-color:${typeColors[mainType] || "#e8f7ff"}">
      <img class="detail-image" src="${getPokemonImage(pokemon)}" alt="${pokemon.name}">
      <div>
        <span class="detail-id">${formatPokemonId(pokemon.id)}</span>
        <h2 class="detail-name" id="modalName">${pokemon.name}</h2>
        <div class="type-list">${createTypeBadges(pokemon.types)}</div>
        <div class="detail-facts">
          <div class="fact"><span>Height</span><strong>${pokemon.height / 10} m</strong></div>
          <div class="fact"><span>Weight</span><strong>${pokemon.weight / 10} kg</strong></div>
        </div>
      </div>
    </div>
    <div class="detail-body">
      <h3>Abilities</h3>
      <div class="abilities">
        ${pokemon.abilities.map(item => `<span class="ability">${item.ability.name.replace("-", " ")}</span>`).join("")}
      </div>
      <h3>Basic stats</h3>
      ${stats.map(stat => `
        <div class="stat-row">
          <span>${statNames[stat.stat.name]}</span>
          <div class="stat-track"><div class="stat-fill" style="width:${Math.min(stat.base_stat, 100)}%"></div></div>
          <span>${stat.base_stat}</span>
        </div>
      `).join("")}
    </div>
  `;

  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");
  document.body.classList.add("modal-open");
  modal.querySelector(".modal-close").focus();
}

function closePokemonDetails() {
  modal.classList.remove("open");
  modal.setAttribute("aria-hidden", "true");
  document.body.classList.remove("modal-open");
}

searchForm.addEventListener("submit", handleSearch);

showAllButton.addEventListener("click", () => {
  searchInput.value = "";
  displayedPokemon = pokemonList;
  renderPokemon(displayedPokemon);
  hideStatus();
});

modal.addEventListener("click", event => {
  if (event.target.hasAttribute("data-close-modal")) {
    closePokemonDetails();
  }
});

document.addEventListener("keydown", event => {
  if (event.key === "Escape" && modal.classList.contains("open")) {
    closePokemonDetails();
  }
});

menuButton.addEventListener("click", () => {
  const isOpen = navLinks.classList.toggle("open");
  menuButton.setAttribute("aria-expanded", String(isOpen));
});

navLinks.addEventListener("click", event => {
  if (event.target.classList.contains("nav-link")) {
    navLinks.classList.remove("open");
    menuButton.setAttribute("aria-expanded", "false");
  }
});

loadInitialPokemon();
