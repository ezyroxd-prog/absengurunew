import html2canvas from "html2canvas-pro";
import { jsPDF } from "jspdf";

export async function exportPdf(elementId: string, filename: string): Promise<void> {
  const element = document.getElementById(elementId);
  if (!element) {
    throw new Error(`Element dengan ID ${elementId} tidak ditemukan.`);
  }

  // 1. Identify all style and link tags
  const styleElements = Array.from(document.querySelectorAll("style"));
  const linkElements = Array.from(document.querySelectorAll("link[rel='stylesheet']")) as HTMLLinkElement[];

  // Save original style contents
  const originalStyles = styleElements.map(el => ({
    element: el,
    content: el.textContent || el.innerHTML || ""
  }));

  // Store temporary elements and disabled links to restore later
  const tempStyles: HTMLStyleElement[] = [];
  const disabledLinks: HTMLLinkElement[] = [];

  // Helper to replace color functions
  const cleanCssText = (cssText: string): string => {
    return cssText
      .replace(/oklch\([^)]+\)/g, "#475569")
      .replace(/oklab\([^)]+\)/g, "#475569")
      .replace(/lab\([^)]+\)/g, "#475569")
      .replace(/lch\([^)]+\)/g, "#475569");
  };

  // Modify inline style tags
  styleElements.forEach(el => {
    const originalText = el.textContent || el.innerHTML || "";
    const cleanedText = cleanCssText(originalText);
    if (el.textContent !== undefined) {
      el.textContent = cleanedText;
    } else {
      el.innerHTML = cleanedText;
    }
  });

  // Handle external link stylesheets
  for (const link of linkElements) {
    try {
      // Check if same origin to avoid CORS issues
      const isSameOrigin = link.href.startsWith(window.location.origin) || !link.href.includes("://");
      if (isSameOrigin) {
        const response = await fetch(link.href);
        if (response.ok) {
          const cssText = await response.text();
          const cleanedText = cleanCssText(cssText);

          // Create temp style tag with cleaned CSS
          const tempStyle = document.createElement("style");
          tempStyle.setAttribute("data-temp-pdf-style", "true");
          tempStyle.textContent = cleanedText;
          document.head.appendChild(tempStyle);
          tempStyles.push(tempStyle);

          // Disable the original link
          link.disabled = true;
          disabledLinks.push(link);
        }
      }
    } catch (e) {
      console.warn("Could not preprocess stylesheet link:", link.href, e);
    }
  }

  try {
    // 2. Generate PDF using html2canvas-pro
    const canvas = await html2canvas(element, {
      scale: 2,
      useCORS: true,
      allowTaint: true,
      backgroundColor: "#ffffff",
      logging: false
    });

    const imgData = canvas.toDataURL("image/png");
    
    // A4 dimensions in pt: 595.28 x 841.89
    const pdf = new jsPDF("p", "pt", "a4");
    const imgWidth = 595.28;
    const pageHeight = 841.89;
    const imgHeight = (canvas.height * imgWidth) / canvas.width;
    
    let heightLeft = imgHeight;
    let position = 0;

    pdf.addImage(imgData, "PNG", 0, position, imgWidth, imgHeight);
    heightLeft -= pageHeight;

    while (heightLeft >= 0) {
      position = heightLeft - imgHeight;
      pdf.addPage();
      pdf.addImage(imgData, "PNG", 0, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;
    }

    pdf.save(`${filename}.pdf`);
  } finally {
    // 3. RESTORE EVERYTHING
    // Restore inline styles
    originalStyles.forEach(item => {
      if (item.element.textContent !== undefined) {
        item.element.textContent = item.content;
      } else {
        item.element.innerHTML = item.content;
      }
    });

    // Re-enable original link tags
    disabledLinks.forEach(link => {
      link.disabled = false;
    });

    // Remove temporary style tags
    tempStyles.forEach(tempStyle => {
      tempStyle.remove();
    });
  }
}
