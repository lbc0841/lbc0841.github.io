// obj enter anim
const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            entry.target.classList.add('show');
            // entry.target.classList.add('glitch');
        } else {
            entry.target.classList.remove('show');
            // entry.target.classList.remove('glitch');
        }
    });
}, {
    threshold: 0.15
});

document.querySelectorAll('.float-in').forEach(el => {
    observer.observe(el);
});

// glitch anim
let glitchAmt = 0;
function burst(){
    const dur = 150+Math.random()*350;

    document.querySelectorAll('.glitch').forEach((g) => {
        g.classList.add('burst');
        g.style.setProperty('--k',2);

        glitchAmt = 1;
        setTimeout(()=>{
                g.classList.remove('burst');
                g.style.setProperty('--k',0);
                glitchAmt=0
            }, dur
        );
    });
    

    setTimeout(burst, dur + 800 + Math.random()*2200);
}

setTimeout(burst,1200);
