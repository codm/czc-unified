import { registerActions } from "../util/dom.js";

/*
Sidebar, Tabs, Navigation, Section Visibility

buildSidebar()
isSectionVisible()
applySectionVisibility()
*/

function isSectionVisible(section, currentMode)
{
  const sectionModes = (section.dataset.modes || 'all').split(' ');
  const sectionUsedInMode = sectionModes.some(function(mode)
    {
      return (mode === 'all')
        || (mode === currentMode.group)
        || (mode === 'coordinator' && currentMode.isCoordinator);
    }
  );
  return sectionUsedInMode;
}

export function applySectionVisibility(currentMode) {
  document.querySelectorAll('section[data-modes]').forEach
  (
    function(section)
    {
      section.classList.toggle('hidden', !isSectionVisible(section, currentMode));
    }
  );
}

export function buildSidebar(currentMode) {
  const navbar = document.getElementById('sidebar-nav');
  if (!navbar)
    return;

  let navbarHtml = '';
  document.querySelectorAll('section[data-nav-label]').forEach(function(section)
  {
    if (!isSectionVisible(section, currentMode))
      return;
    const label = section.dataset.navLabel;
    const icon  = section.dataset.navIcon || '';
    const href  = section.dataset.navHref || ('#' + section.id);
    navbarHtml += '<li><a href="' + href + '">'
          + (icon ? '<svg class="icon-stroke"><use href="#' + icon + '"/></svg> ' : '')
          + label
          + '</a></li>';
  });
  navbar.innerHTML = navbarHtml;

  // closes sidebar after click on mobile
  navbar.querySelectorAll('a').forEach(function(link)
  {
    link.addEventListener('click', function() {
      document.querySelector('.app-body').classList.remove('sidebar-open');
    });
  });
}

export function initNavigation() {
  registerActions({ toggleSidebar, closeSidebar });

  document.querySelectorAll("div ul li a").forEach(function(link) {
    link.addEventListener("click", function() {
      document.querySelectorAll("div ul li a").forEach(function(tab) {
        tab.classList.remove("active");
      });
      link.classList.add("active");

      const tabIndex = link.id.slice(5, 6);
      const panes = document.querySelectorAll(".tab-pane");
      panes.forEach(function(pane) {
        pane.className = "tab-pane";
      });
      panes[tabIndex].className = "tab-pane active";
    });
  });
}

function toggleSidebar() {
  document.querySelector('.app-body').classList.toggle('sidebar-open');
}

function closeSidebar() {
  document.querySelector('.app-body').classList.remove('sidebar-open');
}
