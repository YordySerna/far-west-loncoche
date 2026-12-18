/* ============================================================
   FAR WEST LONCOCHE — Propuesta de autor (IIFE, cero librerías)
   ============================================================ */
(function () {
  'use strict';

  if (window.__rescate) {
    clearTimeout(window.__rescate);
    window.__rescate = null;
  }

  var TEL_WA = '56968304192';
  var STORAGE_KEY = 'farwest_autor_comanda_v1';
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }

  function formatoPeso(n) {
    var num = Math.max(0, Math.round(Number(n) || 0));
    return '$' + num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }

  function padDer(txt, largo) {
    var s = String(txt || '');
    while (s.length < largo) s += ' ';
    return s;
  }

  function padIzq(txt, largo) {
    var s = String(txt || '');
    while (s.length < largo) s = ' ' + s;
    return s;
  }

  function envolverColumna(texto, ancho) {
    var palabras = String(texto || '').trim().split(/\s+/);
    var lineas = [];
    var actual = '';
    palabras.forEach(function (pal) {
      if (!pal) return;
      if (!actual) {
        if (pal.length > ancho) {
          lineas.push(pal.slice(0, ancho));
          actual = pal.slice(ancho);
        } else {
          actual = pal;
        }
      } else if ((actual.length + 1 + pal.length) <= ancho) {
        actual += ' ' + pal;
      } else {
        lineas.push(actual);
        actual = pal.length > ancho ? pal.slice(0, ancho) : pal;
      }
    });
    if (actual) lineas.push(actual);
    return lineas.length ? lineas : [''];
  }

  function armarTablaWa(items, total) {
    var W_CANT = 4;
    var W_PROD = 15;
    var W_VAL = 8;
    var sep = '-----+-----------------+---------';
    var out = [
      '```',
      padDer('CANT', W_CANT) + ' | ' + padDer('PRODUCTO', W_PROD) + ' | ' + padIzq('TOTAL', W_VAL),
      sep
    ];

    items.forEach(function (it) {
      var cantTxt = padIzq(it.qty + 'x', W_CANT);
      var valTxt = padIzq(formatoPeso(it.qty * it.precio), W_VAL);
      var trozos = envolverColumna(it.nombre, W_PROD);
      trozos.forEach(function (linea, idx) {
        out.push(
          (idx === 0 ? cantTxt : padDer('', W_CANT)) + ' | ' +
          padDer(linea, W_PROD) + ' | ' +
          (idx === 0 ? valTxt : padDer('', W_VAL))
        );
      });
    });

    out.push(sep);
    out.push(padDer('', W_CANT) + ' | ' + padDer('TOTAL ESTIMADO', W_PROD) + ' | ' + padIzq(formatoPeso(total), W_VAL));
    out.push('```');
    return out.join('\n');
  }

  function normalizar(txt) {
    return (txt || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  }

  var toastsBox = $('#toasts');
  function avisar(texto) {
    if (!toastsBox) return;
    var el = document.createElement('div');
    el.className = 'toast';
    el.textContent = texto;
    toastsBox.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 2500);
  }

  /* ============================================================
     0. CORTINA DE ENTRADA TEMÁTICA (permite saltarla con click)
     ============================================================ */
  var introTelon = $('#introTelon');
  if (introTelon) {
    var cerrarIntro = function () { introTelon.classList.add('ya-salio'); };
    introTelon.addEventListener('click', cerrarIntro);
    introTelon.addEventListener('animationend', function (e) {
      if (e.target === introTelon) cerrarIntro();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !introTelon.classList.contains('ya-salio')) cerrarIntro();
    });
    setTimeout(cerrarIntro, 2600);
  }

  /* ============================================================
     1. MENÚ DEL DÍA (sincronizado con datos/menu-hoy.js)
     ============================================================ */
  var datosDia = window.FARWEST_MENU_HOY || null;
  var heroFechaEl = $('#heroFecha');
  var heroPrecioEl = $('#heroPrecio');
  var diaFechaEl = $('#diaFecha');
  var diaHoraEl = $('#diaHora');
  var diaPrecioEl = $('#diaPrecio');
  var diaEtiquetaEl = $('#diaEtiqueta');
  var diaEntradaEl = $('#diaEntrada');
  var diaPostreEl = $('#diaPostre');
  var diaFotoEl = $('#diaFoto');
  var diaNotaFotoEl = $('#diaNotaFoto');
  var diaFondosEl = $('#diaFondos');
  var diaAcompEl = $('#diaAcomp');
  var diaResumenEl = $('#diaResumen');
  var diaSumarBtn = $('#diaSumar');
  var diaWaLink = $('#diaWa');

  var precioDia = (datosDia && Number(datosDia.precio)) || 10000;
  var entradaDia = (datosDia && datosDia.entrada) || (diaEntradaEl ? diaEntradaEl.textContent.trim() : 'Entrada');
  var postreDia = (datosDia && datosDia.postre) || (diaPostreEl ? diaPostreEl.textContent.trim() : 'Postre');
  var fondoElegido = '';
  var acompElegido = '';
  var mesaActual = '';

  /* Detección automática de QR de mesa (?mesa=4) */
  var cintaMesaEl = $('#cintaMesa');
  var cintaMesaTxtEl = $('#cintaMesaTxt');
  var cintaMesaCerrar = $('#cintaMesaCerrar');
  try {
    var mParam = new URLSearchParams(window.location.search).get('mesa');
    if (mParam) {
      var limpia = mParam.replace(/[^a-zA-Z0-9\- ]/g, '').trim().slice(0, 8);
      if (limpia) mesaActual = limpia;
    }
  } catch (err) { /* navegadores antiguos */ }

  function pintarCintaMesa() {
    if (!cintaMesaEl) return;
    document.body.classList.toggle('modo-mesa', Boolean(mesaActual));
    if (mesaActual) {
      if (cintaMesaTxtEl) cintaMesaTxtEl.textContent = 'Mesa ' + mesaActual + ' · Tu pedido saldrá marcado';
      cintaMesaEl.hidden = false;
    } else {
      cintaMesaEl.hidden = true;
    }
  }

  if (cintaMesaCerrar) {
    cintaMesaCerrar.addEventListener('click', function () {
      mesaActual = '';
      pintarCintaMesa();
      actualizarResumenDia();
    });
  }

  function crearSvgIcono(idRef) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('class', 'ico');
    var use = document.createElementNS(ns, 'use');
    use.setAttribute('href', idRef);
    svg.appendChild(use);
    return svg;
  }

  function actualizarFotoDia(src, nota, nombreFondo) {
    if (!diaFotoEl || !src) return;
    if (diaFotoEl.getAttribute('src') !== src) {
      diaFotoEl.classList.add('cambiando');
      setTimeout(function () {
        diaFotoEl.src = src;
        diaFotoEl.alt = (nombreFondo || 'Plato del Menú del Día') + ' (imagen referencial)';
        diaFotoEl.classList.remove('cambiando');
      }, 150);
    }
    if (diaNotaFotoEl && nota) {
      diaNotaFotoEl.textContent = nota + ' · preparado cada mañana en cocina.';
    }
  }

  function actualizarResumenDia() {
    if (diaResumenEl) {
      diaResumenEl.textContent = entradaDia + ' + ' + fondoElegido + ' + ' + acompElegido + ' + ' + postreDia;
    }
    if (diaSumarBtn) {
      diaSumarBtn.textContent = 'Sumar a comanda · ' + formatoPeso(precioDia);
    }
    if (diaWaLink) {
      var fechaTxt = diaFechaEl ? diaFechaEl.textContent.trim() : 'hoy';
      var tablaDia = armarTablaWa(
        [{ qty: 1, nombre: 'Menú del Día: ' + fondoElegido + ' + ' + acompElegido, precio: precioDia }],
        precioDia
      );
      var lineasDia = [
        '*PEDIDO MENÚ DEL DÍA · FAR WEST*',
        tablaDia,
        '*Fecha:* ' + fechaTxt,
        '*Incluye:* ' + entradaDia + ' y ' + postreDia
      ];
      if (mesaActual) lineasDia.push('*Mesa:* ' + mesaActual);
      diaWaLink.href = 'https://wa.me/' + TEL_WA + '?text=' + encodeURIComponent(lineasDia.join('\n'));
    }
  }

  function inicializarMenuDia() {
    if (datosDia) {
      if (heroFechaEl && datosDia.fecha) heroFechaEl.textContent = datosDia.fecha;
      if (heroPrecioEl) heroPrecioEl.textContent = formatoPeso(precioDia);
      if (diaFechaEl && datosDia.fecha) diaFechaEl.textContent = datosDia.fecha;
      if (diaHoraEl && datosDia.horario) diaHoraEl.textContent = datosDia.horario;
      if (diaPrecioEl) diaPrecioEl.textContent = formatoPeso(precioDia);
      if (diaEtiquetaEl && datosDia.etiqueta) diaEtiquetaEl.textContent = datosDia.etiqueta;
      if (diaEntradaEl && datosDia.entrada) diaEntradaEl.textContent = datosDia.entrada;
      if (diaPostreEl && datosDia.postre) diaPostreEl.textContent = datosDia.postre;
      if (diaFotoEl && datosDia.foto) {
        diaFotoEl.src = datosDia.foto;
        if (datosDia.fotoAlt) diaFotoEl.alt = datosDia.fotoAlt;
      }
      if (diaNotaFotoEl && datosDia.notaFoto) diaNotaFotoEl.textContent = datosDia.notaFoto;

      if (diaFondosEl && Array.isArray(datosDia.fondos) && datosDia.fondos.length) {
        diaFondosEl.textContent = '';
        datosDia.fondos.forEach(function (f, i) {
          var fotoFondo = f.foto || datosDia.foto || 'images/menu-dia.jpg';
          var notaFondo = f.fotoNota || (f.nombre + ' · imagen referencial');

          var wrap = document.createElement('div');
          wrap.className = 'fondo-wrap' + (i === 0 ? ' is-on' : '');
          wrap.setAttribute('data-fondo', f.nombre);
          wrap.setAttribute('data-foto', fotoFondo);
          wrap.setAttribute('data-nota', notaFondo);

          var btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'fila-fondo' + (i === 0 ? ' is-on' : '');
          btn.setAttribute('role', 'radio');
          btn.setAttribute('aria-checked', i === 0 ? 'true' : 'false');
          btn.setAttribute('data-fondo', f.nombre);

          var chk = document.createElement('span');
          chk.className = 'marca-chk';
          chk.setAttribute('aria-hidden', 'true');
          chk.appendChild(crearSvgIcono('#i-check'));

          var txt = document.createElement('span');
          txt.className = 'fila-fondo__txt';
          var st = document.createElement('strong');
          st.textContent = f.nombre;
          txt.appendChild(st);
          if (f.nota) {
            var sm = document.createElement('small');
            sm.textContent = f.nota;
            txt.appendChild(sm);
          }

          var icoFoto = document.createElement('span');
          icoFoto.className = 'fila-fondo__ico';
          icoFoto.setAttribute('aria-hidden', 'true');
          icoFoto.appendChild(crearSvgIcono('#i-foto'));

          btn.appendChild(chk);
          btn.appendChild(txt);
          btn.appendChild(icoFoto);

          var prev = document.createElement('div');
          prev.className = 'fondo-preview';
          var prevIn = document.createElement('div');
          prevIn.className = 'fondo-preview__in';
          var img = document.createElement('img');
          img.src = fotoFondo;
          img.width = 900;
          img.height = 600;
          img.alt = f.nombre + ' (referencial)';
          img.loading = 'lazy';
          img.decoding = 'async';
          var ley = document.createElement('span');
          ley.textContent = 'Foto referencial del plato seleccionado';
          prevIn.appendChild(img);
          prevIn.appendChild(ley);
          prev.appendChild(prevIn);

          wrap.appendChild(btn);
          wrap.appendChild(prev);
          diaFondosEl.appendChild(wrap);
        });
      }

      if (diaAcompEl && Array.isArray(datosDia.acompanamientos) && datosDia.acompanamientos.length) {
        diaAcompEl.textContent = '';
        datosDia.acompanamientos.forEach(function (a, i) {
          var btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'btn-acomp' + (i === 0 ? ' is-on' : '');
          btn.setAttribute('role', 'radio');
          btn.setAttribute('aria-checked', i === 0 ? 'true' : 'false');
          btn.setAttribute('data-acomp', a);
          btn.textContent = a;
          diaAcompEl.appendChild(btn);
        });
      }
    }

    var pf = $('.fila-fondo.is-on', diaFondosEl) || $('.fila-fondo', diaFondosEl);
    var pa = $('.btn-acomp.is-on', diaAcompEl) || $('.btn-acomp', diaAcompEl);
    fondoElegido = pf ? pf.getAttribute('data-fondo') : 'Plato del día';
    acompElegido = pa ? pa.getAttribute('data-acomp') : 'Acompañamiento';
    actualizarResumenDia();
  }

  if (diaFondosEl) {
    diaFondosEl.addEventListener('click', function (e) {
      var btn = e.target.closest('.fila-fondo');
      if (!btn) return;
      var wrap = btn.closest('.fondo-wrap');
      $$('.fondo-wrap', diaFondosEl).forEach(function (w) {
        var on = w === wrap;
        w.classList.toggle('is-on', on);
        var b = $('.fila-fondo', w);
        if (b) {
          b.classList.toggle('is-on', on);
          b.setAttribute('aria-checked', on ? 'true' : 'false');
        }
      });
      fondoElegido = btn.getAttribute('data-fondo') || fondoElegido;
      if (wrap) {
        actualizarFotoDia(wrap.getAttribute('data-foto'), wrap.getAttribute('data-nota'), fondoElegido);
      }
      actualizarResumenDia();
    });
  }

  if (diaAcompEl) {
    diaAcompEl.addEventListener('click', function (e) {
      var btn = e.target.closest('.btn-acomp');
      if (!btn) return;
      $$('.btn-acomp', diaAcompEl).forEach(function (b) {
        var on = b === btn;
        b.classList.toggle('is-on', on);
        b.setAttribute('aria-checked', on ? 'true' : 'false');
      });
      acompElegido = btn.getAttribute('data-acomp') || acompElegido;
      actualizarResumenDia();
    });
  }

  /* ============================================================
     2. RELATO STICKY (cambia la foto fija al avanzar en los 3 pasos)
     ============================================================ */
  var pasosRelato = $$('.relato__paso[data-paso]');
  var fotosRelato = $$('.relato__foto[data-escena]');

  function activarEscena(clave) {
    fotosRelato.forEach(function (img) {
      img.classList.toggle('activa', img.getAttribute('data-escena') === clave);
    });
  }

  if (pasosRelato.length && fotosRelato.length && 'IntersectionObserver' in window) {
    var obsRelato = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          activarEscena(en.target.getAttribute('data-paso'));
        }
      });
    }, { rootMargin: '-32% 0px -38% 0px', threshold: 0.05 });

    pasosRelato.forEach(function (p) { obsRelato.observe(p); });
  }

  /* ============================================================
     3. CARTA Y COMANDA
     ============================================================ */
  var menuGrid = $('#menuGrid');
  var tabsWrap = $('#tabs');
  var searchWrap = $('#search');
  var searchInput = $('#searchInput');
  var searchClear = $('#searchClear');
  var navComandaBtn = $('#navComanda');
  var navCountEl = $('#navCount');
  var dockComandaBtn = $('#dockComanda');
  var dockTotalEl = $('#dockTotal');
  var scrimEl = $('#scrim');
  var sheetEl = $('#sheet');
  var sheetCloseBtn = $('#sheetClose');
  var ticketEl = $('#ticket');
  var totalValueEl = $('#totalValue');
  var modeChoiceEl = $('#modeChoice');
  var payChoiceEl = $('#payChoice');
  var clientNameEl = $('#clientName');
  var clientNoteEl = $('#clientNote');
  var sendOrderBtn = $('#sendOrder');
  var clearOrderBtn = $('#clearOrder');

  var catalogo = {};
  var platosDom = $$('.plato', menuGrid).map(function (el) {
    var id = el.getAttribute('data-id');
    var cat = el.getAttribute('data-cat') || 'todo';
    var nom = ($('.plato__nom', el) ? $('.plato__nom', el).textContent : '').trim();
    var desc = ($('.plato__desc', el) ? $('.plato__desc', el).textContent : '').trim();
    var valTxt = ($('.plato__val', el) ? $('.plato__val', el).textContent : '0').replace(/[^\d]/g, '');
    var precio = parseInt(valTxt, 10) || 0;
    catalogo[id] = { id: id, nombre: nom, precio: precio };
    return { id: id, cat: cat, el: el, texto: normalizar(nom + ' ' + desc) };
  });

  var estado = { pedido: {}, modo: 'local', pago: 'efectivo' };
  try {
    var raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      var parsed = JSON.parse(raw);
      if (parsed && typeof parsed.pedido === 'object') estado.pedido = parsed.pedido;
      if (parsed && parsed.modo) estado.modo = parsed.modo;
      if (parsed && parsed.pago) estado.pago = parsed.pago;
    }
  } catch (err) { /* ignorar */ }

  if (mesaActual) {
    estado.modo = 'local';
  }

  function guardar() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(estado)); } catch (err) { /* ignorar */ }
  }

  function agregarItem(id, nombre, precio) {
    if (estado.pedido[id]) estado.pedido[id].qty += 1;
    else estado.pedido[id] = { id: id, nombre: nombre, precio: precio, qty: 1 };
    guardar();
    renderComanda();
  }

  function cambiarCantidad(id, delta) {
    if (!estado.pedido[id]) return;
    estado.pedido[id].qty += delta;
    if (estado.pedido[id].qty <= 0) delete estado.pedido[id];
    guardar();
    renderComanda();
  }

  function crearStepper(id, qty, nombre) {
    var wrap = document.createElement('div');
    wrap.className = 'stepper';
    var bMenos = document.createElement('button');
    bMenos.type = 'button';
    bMenos.setAttribute('data-menos', id);
    bMenos.setAttribute('aria-label', 'Quitar ' + nombre);
    bMenos.textContent = '−';

    var q = document.createElement('span');
    q.className = 'stepper__q';
    q.textContent = String(qty);

    var bMas = document.createElement('button');
    bMas.type = 'button';
    bMas.setAttribute('data-mas', id);
    bMas.setAttribute('aria-label', 'Sumar ' + nombre);
    bMas.textContent = '+';

    wrap.appendChild(bMenos);
    wrap.appendChild(q);
    wrap.appendChild(bMas);
    return wrap;
  }

  function renderComanda() {
    var items = Object.keys(estado.pedido).map(function (k) { return estado.pedido[k]; });
    var unidades = 0;
    var monto = 0;
    items.forEach(function (it) { unidades += it.qty; monto += it.qty * it.precio; });

    if (navCountEl) navCountEl.textContent = String(unidades);
    if (dockTotalEl) dockTotalEl.textContent = formatoPeso(monto);
    if (totalValueEl) totalValueEl.textContent = formatoPeso(monto);

    platosDom.forEach(function (p) {
      var ctrl = $('.plato__ctrl', p.el);
      if (!ctrl) return;
      var en = estado.pedido[p.id];
      p.el.classList.toggle('is-in-order', Boolean(en));
      ctrl.textContent = '';
      if (en) {
        ctrl.appendChild(crearStepper(p.id, en.qty, en.nombre));
      } else {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'btn-mas';
        b.setAttribute('data-mas', p.id);
        b.setAttribute('aria-label', 'Agregar ' + catalogo[p.id].nombre);
        b.textContent = '+';
        ctrl.appendChild(b);
      }
    });

    if (ticketEl) {
      ticketEl.textContent = '';
      if (!items.length) {
        var emp = document.createElement('p');
        emp.className = 'ticket__empty';
        emp.textContent = 'Tu comanda está vacía. Agrega el Menú del Día o platos de la carta.';
        ticketEl.appendChild(emp);
      } else {
        items.forEach(function (it) {
          var row = document.createElement('div');
          row.className = 'ticket__row';
          var info = document.createElement('div');
          var n = document.createElement('div');
          n.className = 'ticket__name';
          n.textContent = it.nombre;
          var s = document.createElement('div');
          s.className = 'ticket__sub';
          s.textContent = it.qty + ' × ' + formatoPeso(it.precio) + ' = ' + formatoPeso(it.qty * it.precio);
          info.appendChild(n);
          info.appendChild(s);
          row.appendChild(info);
          row.appendChild(crearStepper(it.id, it.qty, it.nombre));
          ticketEl.appendChild(row);
        });
      }
    }

    if (modeChoiceEl) {
      $$('button[data-mode]', modeChoiceEl).forEach(function (b) {
        var on = b.getAttribute('data-mode') === estado.modo;
        b.classList.toggle('is-on', on);
        b.setAttribute('aria-checked', on ? 'true' : 'false');
      });
    }

    if (payChoiceEl) {
      $$('button[data-pay]', payChoiceEl).forEach(function (b) {
        var on = b.getAttribute('data-pay') === estado.pago;
        b.classList.toggle('is-on', on);
        b.setAttribute('aria-checked', on ? 'true' : 'false');
      });
    }
  }

  if (diaSumarBtn) {
    diaSumarBtn.addEventListener('click', function () {
      var idDia = 'dia::' + normalizar(fondoElegido) + '::' + normalizar(acompElegido);
      agregarItem(idDia, 'Menú del Día (' + fondoElegido + ' + ' + acompElegido + ')', precioDia);
      avisar('Menú del Día sumado a tu comanda');
    });
  }

  if (menuGrid) {
    menuGrid.addEventListener('click', function (e) {
      var m = e.target.closest('[data-mas]');
      if (m) {
        var id = m.getAttribute('data-mas');
        if (catalogo[id]) {
          var nuevo = !estado.pedido[id];
          agregarItem(id, catalogo[id].nombre, catalogo[id].precio);
          if (nuevo) avisar('Agregado: ' + catalogo[id].nombre);
        }
        return;
      }
      var q = e.target.closest('[data-menos]');
      if (q) {
        cambiarCantidad(q.getAttribute('data-menos'), -1);
        return;
      }
      var tog = e.target.closest('.plato__toggle');
      if (tog) {
        var card = tog.closest('.plato');
        if (!card) return;
        var abrir = !card.classList.contains('is-open');
        $$('.plato.is-open', menuGrid).forEach(function (otra) {
          otra.classList.remove('is-open');
          var bt = $('.plato__toggle', otra);
          if (bt) bt.setAttribute('aria-expanded', 'false');
        });
        if (abrir) {
          card.classList.add('is-open');
          tog.setAttribute('aria-expanded', 'true');
        }
      }
    });
  }

  if (ticketEl) {
    ticketEl.addEventListener('click', function (e) {
      var m = e.target.closest('[data-mas]');
      if (m) { cambiarCantidad(m.getAttribute('data-mas'), 1); return; }
      var q = e.target.closest('[data-menos]');
      if (q) cambiarCantidad(q.getAttribute('data-menos'), -1);
    });
  }

  var catActual = 'todo';
  var vacioEl = null;
  function filtrarCarta() {
    var q = normalizar(searchInput ? searchInput.value : '');
    if (searchWrap) searchWrap.classList.toggle('has-value', q.length > 0);
    var vis = 0;
    platosDom.forEach(function (p) {
      var ok = (catActual === 'todo' || p.cat === catActual) && (!q || p.texto.indexOf(q) !== -1);
      p.el.hidden = !ok;
      if (ok) vis += 1;
    });
    if (menuGrid) {
      if (vis === 0) {
        if (!vacioEl) {
          vacioEl = document.createElement('p');
          vacioEl.className = 'menu-empty';
          vacioEl.textContent = 'Sin resultados para esa búsqueda. Prueba otra palabra o toca «Todo».';
          menuGrid.appendChild(vacioEl);
        }
        vacioEl.hidden = false;
      } else if (vacioEl) {
        vacioEl.hidden = true;
      }
    }
  }

  if (tabsWrap) {
    tabsWrap.addEventListener('click', function (e) {
      var t = e.target.closest('.filtro[data-cat]');
      if (!t) return;
      catActual = t.getAttribute('data-cat');
      $$('.filtro', tabsWrap).forEach(function (x) {
        var on = x === t;
        x.classList.toggle('is-active', on);
        x.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      filtrarCarta();
    });
  }
  if (searchInput) searchInput.addEventListener('input', filtrarCarta);
  if (searchClear) {
    searchClear.addEventListener('click', function () {
      if (searchInput) { searchInput.value = ''; searchInput.focus(); }
      filtrarCarta();
    });
  }

  var cierreTimer = null;
  function abrirComanda() {
    if (!sheetEl || !scrimEl) return;
    if (cierreTimer) { clearTimeout(cierreTimer); cierreTimer = null; }
    sheetEl.hidden = false;
    requestAnimationFrame(function () {
      sheetEl.classList.add('is-open');
      scrimEl.classList.add('is-open');
    });
    if (sheetCloseBtn) sheetCloseBtn.focus();
  }
  function cerrarComanda() {
    if (!sheetEl || !scrimEl) return;
    sheetEl.classList.remove('is-open');
    scrimEl.classList.remove('is-open');
    cierreTimer = setTimeout(function () { sheetEl.hidden = true; }, 280);
  }
  if (navComandaBtn) navComandaBtn.addEventListener('click', abrirComanda);
  if (dockComandaBtn) dockComandaBtn.addEventListener('click', abrirComanda);
  if (sheetCloseBtn) sheetCloseBtn.addEventListener('click', cerrarComanda);
  if (scrimEl) scrimEl.addEventListener('click', cerrarComanda);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && sheetEl && !sheetEl.hidden) cerrarComanda();
  });

  if (modeChoiceEl) {
    modeChoiceEl.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-mode]');
      if (!b) return;
      estado.modo = b.getAttribute('data-mode');
      guardar();
      renderComanda();
    });
  }
  if (payChoiceEl) {
    payChoiceEl.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-pay]');
      if (!b) return;
      estado.pago = b.getAttribute('data-pay');
      guardar();
      renderComanda();
    });
  }
  if (clearOrderBtn) {
    clearOrderBtn.addEventListener('click', function () {
      estado.pedido = {};
      guardar();
      renderComanda();
      avisar('Comanda vaciada');
    });
  }
  if (sendOrderBtn) {
    sendOrderBtn.addEventListener('click', function () {
      var items = Object.keys(estado.pedido).map(function (k) { return estado.pedido[k]; });
      if (!items.length) { avisar('Agrega al menos un plato primero'); return; }
      var nota = clientNoteEl ? clientNoteEl.value.trim() : '';
      var nombre = clientNameEl ? clientNameEl.value.trim() : '';
      if (estado.modo === 'delivery' && !nota) {
        avisar('Indica tu dirección en comentarios para delivery');
        if (clientNoteEl) clientNoteEl.focus();
        return;
      }
      var modTxt = { local: 'Consumo en local', retiro: 'Retiro en local', delivery: 'Delivery en Loncoche' };
      var pagoTxt = { efectivo: 'Efectivo', tarjeta: 'Tarjeta (Mercado Pago)', transferencia: 'Transferencia' };
      var tot = 0;
      items.forEach(function (it) { tot += it.qty * it.precio; });
      var lines = [
        '*PEDIDO FAR WEST*',
        armarTablaWa(items, tot),
        '*Modalidad:* ' + (modTxt[estado.modo] || estado.modo),
        '*Pago:* ' + (pagoTxt[estado.pago] || estado.pago)
      ];
      if (mesaActual) lines.push('*Mesa:* ' + mesaActual);
      if (nombre) lines.push('*Nombre:* ' + nombre);
      if (nota) lines.push('*Nota / Dirección:* ' + nota);
      window.open('https://wa.me/' + TEL_WA + '?text=' + encodeURIComponent(lines.join('\n')), '_blank', 'noopener');
    });
  }

  /* ============================================================
     4. ESTADO EN VIVO, CUENTA VIERNES, .ICS, LIGHTBOX Y COPIAR
     ============================================================ */
  var estadoEl = $('#estado');
  var estadoTxtEl = $('#estadoTxt');
  function actualizarEstado() {
    if (!estadoEl || !estadoTxtEl) return;
    var ahora = new Date();
    var dia = ahora.getDay(), hora = ahora.getHours(), min = ahora.getMinutes();
    try {
      var ps = new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/Santiago', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false
      }).formatToParts(ahora);
      var m = {}; ps.forEach(function (p) { m[p.type] = p.value; });
      var mapD = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
      if (mapD[m.weekday] !== undefined) dia = mapD[m.weekday];
      hora = parseInt(m.hour, 10) % 24;
      min = parseInt(m.minute, 10);
    } catch (e) { /* usar hora local */ }
    var mins = hora * 60 + min;
    var madSab = (dia === 6 && mins < 210);
    var open = (mins >= 720) || madSab;
    estadoEl.classList.toggle('is-open', open);
    estadoTxtEl.textContent = open
      ? ((dia === 5 || madSab) ? 'Abierto · hasta 03:30' : 'Abierto · hasta 00:00')
      : 'Abre a las 12:00';
  }

  var cdBox = $('#cdKaraoke');
  var btnIcs = $('#btnIcs');
  function proxViernes() {
    var ahora = new Date();
    var d = new Date(ahora.getTime());
    var diff = (5 - d.getDay() + 7) % 7;
    d.setDate(d.getDate() + diff);
    d.setHours(22, 0, 0, 0);
    if (diff === 0 && ahora.getHours() >= 22) return null;
    if (d <= ahora) d.setDate(d.getDate() + 7);
    return d;
  }
  function pintarCuenta() {
    if (!cdBox) return;
    var ahora = new Date();
    var vivo = (ahora.getDay() === 5 && ahora.getHours() >= 22) ||
      (ahora.getDay() === 6 && (ahora.getHours() < 3 || (ahora.getHours() === 3 && ahora.getMinutes() <= 30)));
    cdBox.textContent = '';
    if (vivo) {
      var sp = document.createElement('span');
      sp.className = 'cd-vivo';
      sp.textContent = 'Hoy hay Karaoke en vivo en Far West';
      cdBox.appendChild(sp);
      return;
    }
    var obj = proxViernes();
    if (!obj) return;
    var seg = Math.max(0, Math.floor((obj - ahora) / 1000));
    [
      { v: Math.floor(seg / 86400), l: 'Días' },
      { v: Math.floor((seg % 86400) / 3600), l: 'Hrs' },
      { v: Math.floor((seg % 3600) / 60), l: 'Min' },
      { v: seg % 60, l: 'Seg' }
    ].forEach(function (u) {
      var c = document.createElement('div');
      c.className = 'cd-celda';
      var st = document.createElement('strong');
      st.textContent = (u.v < 10 ? '0' : '') + u.v;
      var lb = document.createElement('span');
      lb.textContent = u.l;
      c.appendChild(st); c.appendChild(lb);
      cdBox.appendChild(c);
    });
  }
  if (btnIcs) {
    btnIcs.addEventListener('click', function () {
      var ini = proxViernes() || new Date();
      var fin = new Date(ini.getTime() + 4 * 3600 * 1000);
      function f(dt) { return dt.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''); }
      var ics = [
        'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Far West Loncoche//ES', 'BEGIN:VEVENT',
        'DTSTART:' + f(ini), 'DTEND:' + f(fin),
        'SUMMARY:Karaoke y Viernes en Far West',
        'LOCATION:Av. Barros Arana 802, Loncoche',
        'DESCRIPTION:Entrada liberada al karaoke, ruleta y promos de barra.',
        'END:VEVENT', 'END:VCALENDAR'
      ].join('\r\n');
      var blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = 'viernes-far-west.ics';
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      avisar('Recordatorio de viernes descargado');
    });
  }

  var visor = $('#visor'), visorImg = $('#visorImg'), visorCap = $('#visorCap'), visorCerrar = $('#visorCerrar');
  $$('[data-lb]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      if (!visor || !visorImg) return;
      visorImg.src = btn.getAttribute('data-lb');
      var img = $('img', btn);
      visorImg.alt = img ? img.alt : '';
      if (visorCap) visorCap.textContent = btn.getAttribute('data-cap') || '';
      if (typeof visor.showModal === 'function') visor.showModal();
    });
  });
  if (visor && visorCerrar) {
    visorCerrar.addEventListener('click', function () { visor.close(); });
    visor.addEventListener('click', function (e) { if (e.target === visor) visor.close(); });
  }

  $$('[data-copy]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var t = btn.getAttribute('data-copy');
      if (t && navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(t).then(function () { avisar('Copiado: ' + t); }, function () { avisar(t); });
      }
    });
  });

  var barra = $('#barra');
  var secciones = $$('main section[id]');
  var linksNav = $$('.barra__links a, .dock a');
  function onScroll() {
    var y = window.scrollY || 0;
    if (barra) barra.classList.toggle('is-stuck', y > 36);
    var actual = '';
    secciones.forEach(function (s) { if (s.offsetTop <= y + 140) actual = s.id; });
    linksNav.forEach(function (a) { a.classList.toggle('is-active', a.getAttribute('href') === '#' + actual); });
  }
  window.addEventListener('scroll', onScroll, { passive: true });

  var heroVideo = $('#heroVideo');
  if (heroVideo) {
    if (reduceMotion) {
      heroVideo.pause();
    } else {
      var listo = function () { heroVideo.classList.add('is-ready'); };
      if (heroVideo.readyState >= 2) listo();
      else {
        heroVideo.addEventListener('canplay', listo, { once: true });
        heroVideo.addEventListener('playing', listo, { once: true });
      }
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (entries) {
          entries.forEach(function (en) {
            if (en.isIntersecting) { var p = heroVideo.play(); if (p && p.catch) p.catch(function () {}); }
            else heroVideo.pause();
          });
        }, { threshold: 0.05 }).observe(heroVideo);
      }
    }
  }

  /* ============================================================
     4B. SELECTOR RÁPIDO DE RESERVA DE MESA
     ============================================================ */
  var reservaBox = $('#reservaRapida');
  var btnReservaWa = $('#btnReservaWa');
  var reservaSel = { personas: '4 personas', dia: 'este viernes', hora: '21:30' };

  function actualizarReservaWa() {
    if (!btnReservaWa) return;
    var texto = 'Hola Far West, quiero reservar mesa para ' + reservaSel.personas +
      ' (' + reservaSel.dia + ' a las ' + reservaSel.hora + ').';
    btnReservaWa.href = 'https://wa.me/' + TEL_WA + '?text=' + encodeURIComponent(texto);
  }

  if (reservaBox) {
    reservaBox.addEventListener('click', function (e) {
      var btn = e.target.closest('.reserva-opts button[data-val]');
      if (!btn) return;
      var grupo = btn.closest('.reserva-opts');
      if (!grupo) return;
      var clave = grupo.getAttribute('data-rg');
      $$('button[data-val]', grupo).forEach(function (b) {
        var on = b === btn;
        b.classList.toggle('is-on', on);
        b.setAttribute('aria-checked', on ? 'true' : 'false');
      });
      if (clave && reservaSel[clave] !== undefined) {
        reservaSel[clave] = btn.getAttribute('data-val');
        actualizarReservaWa();
      }
    });
  }

  pintarCintaMesa();
  inicializarMenuDia();
  actualizarReservaWa();
  renderComanda();
  actualizarEstado();
  pintarCuenta();
  onScroll();
  setInterval(actualizarEstado, 60000);
  setInterval(pintarCuenta, 1000);
})();
