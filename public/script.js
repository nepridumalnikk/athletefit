function toggleTheme() {
  document.body.classList.toggle("dark");

  if (document.body.classList.contains("dark")) {
    localStorage.setItem("theme", "dark");
  } else {
    localStorage.setItem("theme", "light");
  }
}

if (localStorage.getItem("theme") === "dark") {
  document.body.classList.add("dark");
}

function showToast(text) {
  localStorage.setItem("toast", text);
}

const toastText = localStorage.getItem("toast");

if (toastText) {
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.textContent = toastText;

  document.body.appendChild(toast);

  setTimeout(() => {
    toast.remove();
  }, 3000);

  localStorage.removeItem("toast");
}

window.addEventListener("load", () => {
  const loader = document.getElementById("loader");

  if (loader) {
    setTimeout(() => {
      loader.style.display = "none";
    }, 1000);
  }
});