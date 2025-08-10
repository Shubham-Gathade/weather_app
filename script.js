
// API key (OpenWeatherMap)
const apiKey = "c07be92a5eb9b52d5e61e945652fa73c";

// DOM elements
const cityInput = document.getElementById("cityInput");
const searchBtn = document.getElementById("searchBtn");
const locateBtn = document.getElementById("locateBtn");
const recentDropdownContainer = document.getElementById("recentDropdownContainer");
const recentDropdown = document.getElementById("recentDropdown");
const errorMsg = document.getElementById("errorMsg");
const currentWeather = document.getElementById("currentWeather");
const cityName = document.getElementById("cityName");
const weatherIcon = document.getElementById("weatherIcon");
const temperature = document.getElementById("temperature");
const description = document.getElementById("description");
const humidity = document.getElementById("humidity");
const wind = document.getElementById("wind");
const forecastContainer = document.getElementById("forecastContainer");

let recentCities = JSON.parse(localStorage.getItem("recentCities")) || [];

// Helper to show error
function showError(msg) {
  errorMsg.textContent = msg;
  errorMsg.classList.remove("hidden");
  setTimeout(() => errorMsg.classList.add("hidden"), 4000);
}

// Convert m/s to km/h
function msToKmh(ms) {
  return (ms * 3.6).toFixed(1);
}

// Render current weather and forecast
async function renderWeatherByCity(city) {
  if (!city) return;
  try {
    // Current weather
    const weatherRes = await fetch(
      `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(city)}&appid=${apiKey}&units=metric`
    );
    if (!weatherRes.ok) throw new Error("City not found");
    const weather = await weatherRes.json();

    cityName.textContent = `${weather.name}, ${weather.sys.country}`;
    weatherIcon.src = `https://openweathermap.org/img/wn/${weather.weather[0].icon}@2x.png`;
    weatherIcon.alt = weather.weather[0].description;
    temperature.textContent = `${weather.main.temp.toFixed(1)}°C`;
    description.textContent = weather.weather[0].description;
    humidity.textContent = weather.main.humidity;
    wind.textContent = msToKmh(weather.wind.speed);
    currentWeather.classList.remove("hidden");

    // Save recent city (no duplicates)
    addRecentCity(weather.name);

    // 5-day forecast (use forecast endpoint and pick items at 12:00)
    const forecastRes = await fetch(
      `https://api.openweathermap.org/data/2.5/forecast?q=${encodeURIComponent(city)}&appid=${apiKey}&units=metric`
    );
    if (!forecastRes.ok) throw new Error("Forecast not available");
    const forecastData = await forecastRes.json();

    // filter for 12:00 entries (approx daily)
    const daily = forecastData.list.filter(item => item.dt_txt.includes("12:00:00")).slice(0,5);

    forecastContainer.innerHTML = "";
    daily.forEach(item => {
      const date = new Date(item.dt_txt).toLocaleDateString();
      const icon = `https://openweathermap.org/img/wn/${item.weather[0].icon}@2x.png`;
      const temp = `${item.main.temp.toFixed(1)}°C`;
      const desc = item.weather[0].description;
      const hum = item.main.humidity;
      const wd = msToKmh(item.wind.speed);

      const card = document.createElement("div");
      card.className = "bg-white p-4 rounded-xl shadow text-center";
      card.innerHTML = `
        <p class="font-semibold">${date}</p>
        <img src="${icon}" alt="${desc}" class="mx-auto w-20 h-20" />
        <p class="text-lg font-bold">${temp}</p>
        <p class="capitalize text-gray-700">${desc}</p>
        <p class="text-sm text-gray-600">Humidity: ${hum}%</p>
        <p class="text-sm text-gray-600">Wind: ${wd} km/h</p>
      `;
      forecastContainer.appendChild(card);
    });
    forecastContainer.classList.remove("hidden");
    recentDropdownContainer.classList.add("hidden");
  } catch (err) {
    showError(err.message);
    currentWeather.classList.add("hidden");
    forecastContainer.classList.add("hidden");
  }
}

// Add recent city
function addRecentCity(city) {
  const normalized = city.trim();
  recentCities = recentCities.filter(c => c.toLowerCase() !== normalized.toLowerCase());
  recentCities.unshift(normalized);
  if (recentCities.length > 5) recentCities.pop();
  localStorage.setItem("recentCities", JSON.stringify(recentCities));
  renderRecentDropdown();
}

// Render recent dropdown (only when typing)
function renderRecentDropdown(filter="") {
  const query = filter.trim().toLowerCase();
  const list = recentCities.filter(c => c.toLowerCase().includes(query));
  if (list.length === 0 || query === "") {
    recentDropdownContainer.classList.add("hidden");
    return;
  }
  recentDropdown.innerHTML = list.map(c => `<li class="p-2 hover:bg-gray-100 cursor-pointer">${c}</li>`).join("");
  recentDropdownContainer.classList.remove("hidden");
}

// Event listeners
searchBtn.addEventListener("click", () => {
  const city = cityInput.value.trim();
  if (!city) { showError("Please enter a city name."); return; }
  renderWeatherByCity(city);
  cityInput.value = "";
});

cityInput.addEventListener("input", (e) => {
  const v = e.target.value;
  if (v.trim() === "") {
    recentDropdownContainer.classList.add("hidden");
    return;
  }
  renderRecentDropdown(v);
});

// Enter key support
cityInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    const city = cityInput.value.trim();
    if (!city) { showError("Please enter a city name."); return; }
    renderWeatherByCity(city);
    cityInput.value = "";
  }
});

// Click on recent item
recentDropdown.addEventListener("click", (e) => {
  if (e.target.tagName === "LI") {
    const selected = e.target.textContent;
    cityInput.value = selected;
    renderWeatherByCity(selected);
  }
});

// Click outside to hide
document.addEventListener("click", (e) => {
  if (!e.target.closest("#recentDropdownContainer") && e.target !== cityInput) {
    recentDropdownContainer.classList.add("hidden");
  }
});

// Locate button
locateBtn.addEventListener("click", () => {
  if (!navigator.geolocation) { showError("Geolocation not supported."); return; }
  navigator.geolocation.getCurrentPosition(async (pos) => {
    try {
      const { latitude, longitude } = pos.coords;
      // reverse lookup using weather endpoint by coords
      const res = await fetch(
        `https://api.openweathermap.org/data/2.5/weather?lat=${latitude}&lon=${longitude}&appid=${apiKey}&units=metric`
      );
      if (!res.ok) throw new Error("Unable to fetch location weather");
      const data = await res.json();
      renderWeatherByCity(data.name);
    } catch (err) {
      showError(err.message);
    }
  }, () => showError("Unable to retrieve location."));
});

// Initialize recent list (but don't auto-show)
renderRecentDropdown();
