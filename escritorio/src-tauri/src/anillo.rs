//! El búfer circular entre el callback de audio y el hilo que manda los paquetes.
//!
//! **El callback de `cpal` no puede esperar ni reservar memoria**: corre en el
//! hilo de audio del sistema, y si se para, el sistema tira lo que no recogió y
//! el sonido llega con huecos. La espiga mandaba un `Vec` nuevo por llamada por un
//! `mpsc`, que reserva en cada bloque; esto no. Un solo escritor (el callback) y
//! un solo lector (el hilo que manda), con dos contadores atómicos que solo
//! crecen. Las muestras se guardan como los bits de un `f32` en un `AtomicU32`,
//! que es lo que deja compartirlas sin `unsafe`.
//!
//! Lleno, **se tira lo nuevo y se cuenta**: quien lee se ha quedado atrás —la
//! página estuvo parada— y lo que no cupo se dice en cada paquete (`perdidas`).

use std::sync::atomic::{AtomicU32, AtomicU64, AtomicUsize, Ordering};

pub struct Anillo {
    datos: Box<[AtomicU32]>,
    /// Cuántas se han escrito desde el principio. Solo lo mueve el escritor.
    escrito: AtomicUsize,
    /// Cuántas se han leído desde el principio. Solo lo mueve el lector.
    leido: AtomicUsize,
    perdidas: AtomicU64,
}

impl Anillo {
    pub fn new(capacidad: usize) -> Self {
        Self {
            datos: (0..capacidad.max(1)).map(|_| AtomicU32::new(0)).collect(),
            escrito: AtomicUsize::new(0),
            leido: AtomicUsize::new(0),
            perdidas: AtomicU64::new(0),
        }
    }

    pub fn capacidad(&self) -> usize {
        self.datos.len()
    }

    /// Mete una muestra. Solo desde el callback de audio: no reserva ni espera.
    pub fn escribir(&self, muestra: f32) {
        let escrito = self.escrito.load(Ordering::Relaxed);
        let leido = self.leido.load(Ordering::Acquire);
        if escrito - leido >= self.datos.len() {
            self.perdidas.fetch_add(1, Ordering::Relaxed);
            return;
        }
        self.datos[escrito % self.datos.len()].store(muestra.to_bits(), Ordering::Relaxed);
        self.escrito.store(escrito + 1, Ordering::Release);
    }

    /// Saca todo lo que haya y lo añade a `destino`. Solo desde el lector.
    pub fn leer(&self, destino: &mut Vec<f32>) {
        let escrito = self.escrito.load(Ordering::Acquire);
        let leido = self.leido.load(Ordering::Relaxed);
        for i in leido..escrito {
            destino.push(f32::from_bits(
                self.datos[i % self.datos.len()].load(Ordering::Relaxed),
            ));
        }
        self.leido.store(escrito, Ordering::Release);
    }

    /// Las que no cupieron desde que se abrió.
    pub fn perdidas(&self) -> u64 {
        self.perdidas.load(Ordering::Relaxed)
    }
}

#[cfg(test)]
mod pruebas {
    use super::*;

    #[test]
    fn lo_que_entra_sale_en_orden() {
        let anillo = Anillo::new(8);
        for m in [0.5, -0.25, 1.0] {
            anillo.escribir(m);
        }
        let mut leido = Vec::new();
        anillo.leer(&mut leido);
        assert_eq!(leido, vec![0.5, -0.25, 1.0]);

        // Leído, ya no está.
        let mut otra_vez = Vec::new();
        anillo.leer(&mut otra_vez);
        assert!(otra_vez.is_empty());
    }

    #[test]
    fn da_la_vuelta_sin_mezclar() {
        let anillo = Anillo::new(4);
        let mut leido = Vec::new();
        for vuelta in 0..5 {
            for i in 0..3 {
                anillo.escribir((vuelta * 3 + i) as f32);
            }
            anillo.leer(&mut leido);
        }
        assert_eq!(leido, (0..15).map(|i| i as f32).collect::<Vec<_>>());
        assert_eq!(anillo.perdidas(), 0);
    }

    #[test]
    fn lleno_tira_lo_nuevo_y_lo_cuenta() {
        let anillo = Anillo::new(3);
        for m in 0..5 {
            anillo.escribir(m as f32);
        }
        let mut leido = Vec::new();
        anillo.leer(&mut leido);
        assert_eq!(leido, vec![0.0, 1.0, 2.0]);
        assert_eq!(anillo.perdidas(), 2);
        assert_eq!(anillo.capacidad(), 3);
    }

    #[test]
    fn un_escritor_y_un_lector_en_hilos_distintos() {
        use std::sync::Arc;
        let anillo = Arc::new(Anillo::new(64));
        let escritor = {
            let anillo = anillo.clone();
            std::thread::spawn(move || {
                for i in 0..10_000 {
                    // Espera a que haya sitio: aquí no se quiere perder nada.
                    while anillo.escrito.load(Ordering::Relaxed)
                        - anillo.leido.load(Ordering::Acquire)
                        >= anillo.capacidad()
                    {
                        std::thread::yield_now();
                    }
                    anillo.escribir(i as f32);
                }
            })
        };
        let mut leido = Vec::with_capacity(10_000);
        while leido.len() < 10_000 {
            anillo.leer(&mut leido);
        }
        escritor.join().unwrap();
        assert!(leido.iter().enumerate().all(|(i, &m)| m == i as f32));
    }
}
